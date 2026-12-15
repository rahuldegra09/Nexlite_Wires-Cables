
import type { ReactNode } from "react";
import { Suspense } from "react";

import { getCurrentUser, getUserPermissions } from "@/lib/permissions";
import AdminShell from "@/components/admin/layout/admin-shell";

export const instant = true;

async function AuthenticatedAdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getCurrentUser();
  const permissions = await getUserPermissions(user.id, user.role);

  return (
    <AdminShell
      userName={user.name || "Administrator"}
      userEmail={user.email}
      userRole={user.role}
      permissions={permissions}
    >
      {children}
    </AdminShell>
  );
}

function ProtectedAdminFallback() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading secure workspace"
      className="admin-glass min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-white"
    >
      <span className="sr-only" role="status">
        Loading secure workspace…
      </span>
      <aside className="fixed inset-y-0 left-0 hidden w-[250px] border-r border-slate-200 bg-white/90 p-5 dark:border-white/10 dark:bg-slate-950/75 lg:block">
        <div className="h-12 w-36 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
        <div className="mt-10 space-y-3">
          {Array.from({ length: 8 }, (_, index) => (
            <div
              key={index}
              className="h-10 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/80"
            />
          ))}
        </div>
      </aside>
      <div className="min-h-screen lg:ml-[250px]">
        <header className="flex h-[76px] items-center justify-between border-b border-slate-200 bg-white/80 px-5 dark:border-white/10 dark:bg-slate-950/70">
          <div className="h-9 w-48 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
          <div className="flex gap-3">
            <div className="size-10 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
            <div className="size-10 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
          </div>
        </header>
        <main className="space-y-6 p-4 sm:p-6">
          <div className="h-9 w-64 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <div
                key={index}
                className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white/90 shadow-sm dark:border-white/10 dark:bg-slate-900/80"
              />
            ))}
          </div>
          <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white/90 shadow-sm dark:border-white/10 dark:bg-slate-900/80" />
        </main>
      </div>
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

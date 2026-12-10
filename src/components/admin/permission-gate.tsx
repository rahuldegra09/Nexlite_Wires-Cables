import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";

import { getCurrentUser, hasPermission } from "@/lib/permissions";
import type { PermissionKey } from "@/lib/permission-types";

function PermissionLoadingFallback() {
  return (
    <section
      aria-busy="true"
      aria-label="Loading workspace section"
      className="space-y-5 p-2"
    >
      <span className="sr-only" role="status">
        Loading workspace section…
      </span>
      <div className="h-9 w-56 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-700" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white/90 dark:border-white/10 dark:bg-slate-900/80"
          />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white/90 dark:border-white/10 dark:bg-slate-900/80" />
    </section>
  );
}

export default function PermissionGate({
  permission,
  children,
}: {
  permission: PermissionKey;
  children: ReactNode;
}) {
  return (
    <Suspense fallback={<PermissionLoadingFallback />}>
      <PermissionCheck permission={permission}>{children}</PermissionCheck>
    </Suspense>
  );
}

async function PermissionCheck({
  permission,
  children,
}: {
  permission: PermissionKey;
  children: ReactNode;
}) {
  const user = await getCurrentUser();
  const allowed = await hasPermission(
    user.id,
    user.role,
    permission,
  );

  if (!allowed) {
    redirect("/admin/login?error=access-denied");
  }

  return children;
}

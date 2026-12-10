import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";

import { getCurrentUser, hasPermission } from "@/lib/permissions";
import type { PermissionKey } from "@/lib/permission-types";

export default function PermissionGate({
  permission,
  children,
}: {
  permission: PermissionKey;
  children: ReactNode;
}) {
  return (
    <Suspense fallback={null}>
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

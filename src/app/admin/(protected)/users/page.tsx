
import { Suspense } from "react";

import PermissionGate from "@/components/admin/permission-gate";
import { getCurrentUserPermissions } from "@/lib/permissions";
import { getPermissionCatalog, getStaffUsers } from "./actions";
import UsersWorkspace from "./users-workspace";

async function UsersContent() {
  const [current, users, permissionCatalog] = await Promise.all([
    getCurrentUserPermissions(),
    getStaffUsers(),
    getPermissionCatalog(),
  ]);
  const granted = new Set(current.permissions);

  return (
    <UsersWorkspace
      initialUsers={users}
      permissionCatalog={permissionCatalog}
      access={{
        actorId: current.user.id,
        canCreate: granted.has("users.create"),
        canEdit: granted.has("users.edit"),
        canDisable: granted.has("users.disable"),
        canDelete: granted.has("users.delete"),
        canManagePermissions: granted.has("users.permissions"),
        canResetPassword: granted.has("users.password"),
        canRevokeSessions: granted.has("users.sessions"),
      }}
    />
  );
}

function UsersSkeleton() {
  return (
    <div className="animate-pulse space-y-5">
      <div className="h-9 w-56 rounded-lg bg-slate-200 dark:bg-slate-800" />
      <div className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-800" />
      <div className="h-96 rounded-2xl bg-slate-200 dark:bg-slate-800" />
    </div>
  );
}

export default function UsersPage() {
  return (
    <Suspense fallback={<UsersSkeleton />}>
      <PermissionGate permission="users.view">
        <UsersContent />
      </PermissionGate>
    </Suspense>
  );
}

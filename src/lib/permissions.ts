
import "server-only";

import { io } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { PermissionKey } from "@/lib/permission-types";

export type { PermissionKey } from "@/lib/permission-types";

// ==========================================
// TYPES
// ==========================================

export type AuthenticatedUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  disabled: boolean;
};

// ==========================================
// CURRENT USER
// ==========================================

export async function getCurrentUser(): Promise<AuthenticatedUser> {
  await io();
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/admin/login");
  }

  const user = await prisma.user.findUnique({
    where: {
      id: session.user.id,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      disabled: true,
    },
  });

  if (!user) {
    redirect("/admin/login?error=access-denied");
  }

  if (user.disabled) {
    redirect("/admin/login?error=account-disabled");
  }

  return user;
}

// ==========================================
// GET ALL EFFECTIVE USER PERMISSIONS
// ==========================================

export async function getUserPermissions(
  userId: string,
  role: string,
): Promise<PermissionKey[]> {
  const definitions = await prisma.permissionDefinition.findMany({
    orderBy: [{ sortOrder: "asc" }, { key: "asc" }],
    select: { key: true },
  });

  if (role === "OWNER" || role === "ADMIN") {
    return definitions.map(({ key }) => key);
  }

  const grants = await prisma.userPermission.findMany({
    where: { userId },
    select: {
      key: true,
      allowed: true,
    },
  });

  const allowed = new Set(
    grants.filter((grant) => grant.allowed).map((grant) => grant.key),
  );
  return definitions
    .map(({ key }) => key)
    .filter((key) => allowed.has(key));
}

// ==========================================
// CHECK ONE PERMISSION
// ==========================================

export async function hasPermission(
  userId: string,
  role: string,
  permission: PermissionKey,
): Promise<boolean> {
  if (role === "OWNER" || role === "ADMIN") {
    return true;
  }

  const grant = await prisma.userPermission.findUnique({
    where: {
      userId_key: {
        userId,
        key: permission,
      },
    },
    select: {
      allowed: true,
    },
  });

  return grant?.allowed ?? false;
}

// ==========================================
// REQUIRE ONE PERMISSION
// ==========================================

export async function requirePermission(
  permission: PermissionKey,
): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();

  const allowed = await hasPermission(
    user.id,
    user.role,
    permission,
  );

  if (!allowed) {
    redirect("/admin/login?error=access-denied");
  }

  return user;
}

// ==========================================
// REQUIRE ANY PERMISSION
// ==========================================

export async function requireAnyPermission(
  permissions: PermissionKey[],
): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();

  for (const permission of permissions) {
    if (
      await hasPermission(user.id, user.role, permission)
    ) {
      return user;
    }
  }

  redirect("/admin/login?error=access-denied");
}

// ==========================================
// REQUIRE ALL PERMISSIONS
// ==========================================

export async function requireAllPermissions(
  permissions: PermissionKey[],
): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();

  for (const permission of permissions) {
    if (
      !(await hasPermission(user.id, user.role, permission))
    ) {
      redirect("/admin/login?error=access-denied");
    }
  }

  return user;
}

// ==========================================
// REQUIRE OWNER OR ADMIN
// ==========================================

export async function requireOwnerOrAdmin(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();

  if (!["OWNER", "ADMIN"].includes(user.role)) {
    redirect("/admin/login?error=access-denied");
  }

  return user;
}

// ==========================================
// REQUIRE OWNER
// ==========================================

export async function requireOwner(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();

  if (user.role !== "OWNER") {
    redirect("/admin/login?error=access-denied");
  }

  return user;
}

// ==========================================
// CURRENT USER + PERMISSIONS
// ==========================================

export async function getCurrentUserPermissions() {
  const user = await getCurrentUser();

  const permissions = await getUserPermissions(
    user.id,
    user.role,
  );

  return {
    user,
    permissions,
    isOwner: user.role === "OWNER",
    isAdmin: user.role === "ADMIN",
  };
}

// ==========================================
// AUDIT LOG
// ==========================================

export async function writeAuditLog(args: {
  actorId: string;
  action: string;
  entityType: string;
  entityId?: string;
  details?: Record<string, unknown>;
}) {
  await prisma.auditLog.create({
    data: {
      actorId: args.actorId,
      action: args.action,
      entityType: args.entityType,
      entityId: args.entityId ?? null,
      details: args.details
        ? JSON.parse(JSON.stringify(args.details))
        : undefined,
    },
  });
}


"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";

import { Prisma } from "@/generated/prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

import {
  requirePermission,
  writeAuditLog,
} from "@/lib/permissions";

// ==========================================
// GET STAFF USERS
// ==========================================

export async function getStaffUsers() {
  await requirePermission("users.view");

  const users = await prisma.user.findMany({
    orderBy: {
      createdAt: "desc",
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      disabled: true,
      createdAt: true,

      permissions: {
        select: {
          key: true,
          allowed: true,
        },
      },

      _count: {
        select: {
          sessions: true,
        },
      },
    },
  });

  return users.map((user) => ({
    ...user,
    createdAt: user.createdAt.toISOString(),
  }));
}

export async function getPermissionCatalog() {
  await requirePermission("users.view");
  return prisma.permissionDefinition.findMany({
    orderBy: [{ module: "asc" }, { sortOrder: "asc" }],
    select: {
      key: true,
      module: true,
      moduleLabel: true,
      label: true,
      sortOrder: true,
    },
  });
}

// ==========================================
// CREATE STAFF ACCOUNT
// ==========================================

export async function createStaffAccount(formData: FormData) {
  const actor = await requirePermission("users.create");

  const name = String(formData.get("name") ?? "").trim();

  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();

  const password = String(formData.get("password") ?? "");

  const role = "STAFF";

  if (name.length < 2) {
    throw new Error("Enter a valid staff name.");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Enter a valid email address.");
  }

  if (password.length < 8 || password.length > 128) {
    throw new Error("Password must contain 8 to 128 characters.");
  }

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existing) {
    throw new Error("This email is already registered.");
  }

  const created = await auth.api.createUser({
    body: {
      name,
      email,
      password,
      role: "STAFF",
    },
    headers: await headers(),
  });

  const userId = created.user.id;

  try {
    await prisma.user.update({
      where: { id: userId },
      data: {
        role,
        disabled: false,
      },
    });
  } catch {
    // Avoid leaving an account with the wrong warehouse role.
    // Do not silently ignore a failed role update.
    throw new Error(
      "Account was created, but its warehouse role could not be saved. Contact the administrator.",
    );
  }

  await writeAuditLog({
    actorId: actor.id,
    action: "CREATE_STAFF",
    entityType: "USER",
    entityId: userId,
    details: {
      name,
      email,
      role,
    },
  });

  revalidatePath("/admin/users");

  return {
    success: true,
    userId,
  };
}

// ==========================================
// UPDATE STAFF DETAILS
// ==========================================

export async function updateStaffDetails(
  userId: string,
  formData: FormData,
) {
  const actor = await requirePermission("users.edit");

  const name = String(formData.get("name") ?? "").trim();

  if (!userId || name.length < 2 || name.length > 120) {
    throw new Error("Enter a valid staff name.");
  }

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      role: true,
    },
  });

  if (!target) {
    throw new Error("Staff account not found.");
  }

  if (["OWNER", "ADMIN"].includes(target.role)) {
    throw new Error("Privileged accounts cannot be modified here.");
  }

  await prisma.user.update({
    where: { id: userId },
    data: { name },
  });

  await writeAuditLog({
    actorId: actor.id,
    action: "UPDATE_STAFF",
    entityType: "USER",
    entityId: userId,
    details: { name },
  });

  revalidatePath("/admin/users");

  return { success: true };
}

// ==========================================
// SAVE INDIVIDUAL PERMISSIONS
// ==========================================

export async function saveStaffPermissions(
  userId: string,
  changes: {
    key: string;
    allowed: boolean;
  }[],
) {
  const actor = await requirePermission("users.permissions");

  if (!userId || !Array.isArray(changes)) {
    throw new Error("Invalid permission update.");
  }

  const definitions = await prisma.permissionDefinition.findMany({
    select: { key: true },
  });
  const allowedKeys = new Set(definitions.map(({ key }) => key));

  if (changes.length > allowedKeys.size) {
    throw new Error("Too many permission changes.");
  }

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      role: true,
    },
  });

  if (!target) {
    throw new Error("Staff account not found.");
  }

  if (
    ["OWNER", "ADMIN"].includes(target.role) ||
    userId === actor.id
  ) {
    throw new Error(
      "You cannot change permissions for this account.",
    );
  }

  const changedKeys = new Set<string>();
  for (const change of changes) {
    if (
      typeof change.key !== "string" ||
      !allowedKeys.has(change.key) ||
      changedKeys.has(change.key) ||
      typeof change.allowed !== "boolean"
    ) {
      throw new Error("Invalid permission value.");
    }
    changedKeys.add(change.key);
  }

  if (changes.length > 0) {
    const updatedAt = new Date();
    const rows = changes.map((change) =>
      Prisma.sql`(
        ${randomUUID()},
        ${userId},
        ${change.key},
        ${change.allowed},
        CURRENT_TIMESTAMP,
        ${updatedAt}
      )`,
    );

    await prisma.$executeRaw(Prisma.sql`
      INSERT INTO "UserPermission"
        ("id", "userId", "key", "allowed", "createdAt", "updatedAt")
      VALUES ${Prisma.join(rows)}
      ON CONFLICT ("userId", "key")
      DO UPDATE SET
        "allowed" = EXCLUDED."allowed",
        "updatedAt" = EXCLUDED."updatedAt"
    `);
  }

  await writeAuditLog({
    actorId: actor.id,
    action: "UPDATE_PERMISSIONS",
    entityType: "USER",
    entityId: userId,
    details: { changes },
  });

  revalidatePath("/admin/users");

  return { success: true };
}

// ==========================================
// RESET STAFF PASSWORD
// ==========================================

export async function resetStaffPassword(
  userId: string,
  newPassword: string,
) {
  const actor = await requirePermission("users.password");

  if (
    !userId ||
    newPassword.length < 8 ||
    newPassword.length > 128
  ) {
    throw new Error("Password must contain 8 to 128 characters.");
  }

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      role: true,
    },
  });

  if (!target) {
    throw new Error("Staff account not found.");
  }

  if (target.role === "OWNER") {
    throw new Error("The Owner password cannot be reset here.");
  }
  if (target.role === "ADMIN" && actor.role !== "OWNER") {
    throw new Error("Only the Owner can reset an Admin password.");
  }

  await auth.api.setUserPassword({
    body: {
      userId,
      newPassword,
    },
    headers: await headers(),
  });

  await prisma.session.deleteMany({
    where: { userId },
  });

  await writeAuditLog({
    actorId: actor.id,
    action: "RESET_STAFF_PASSWORD",
    entityType: "USER",
    entityId: userId,
  });

  revalidatePath("/admin/users");

  return { success: true };
}

// ==========================================
// ENABLE / DISABLE STAFF
// ==========================================

export async function setStaffDisabled(
  userId: string,
  disabled: boolean,
) {
  const actor = await requirePermission("users.disable");

  if (!userId || typeof disabled !== "boolean") {
    throw new Error("Invalid account status.");
  }

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      role: true,
    },
  });

  if (!target) {
    throw new Error("Staff account not found.");
  }

  if (target.role === "OWNER") {
    throw new Error("The Owner account cannot be disabled.");
  }
  if (target.role === "ADMIN" && actor.role !== "OWNER") {
    throw new Error("Only the Owner can disable an Admin account.");
  }

  if (userId === actor.id) {
    throw new Error("You cannot disable your own account.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { disabled },
    });

    if (disabled) {
      await tx.session.deleteMany({
        where: { userId },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: disabled ? "DISABLE_STAFF" : "ENABLE_STAFF",
        entityType: "USER",
        entityId: userId,
      },
    });
  });

  revalidatePath("/admin/users");

  return { success: true };
}

// ==========================================
// REVOKE STAFF SESSIONS
// ==========================================

export async function revokeStaffSessions(userId: string) {
  const actor = await requirePermission("users.sessions");

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      role: true,
    },
  });

  if (!target) {
    throw new Error("Staff account not found.");
  }

  if (target.role === "OWNER") {
    throw new Error("Owner sessions cannot be revoked here.");
  }
  if (target.role === "ADMIN" && actor.role !== "OWNER") {
    throw new Error("Only the Owner can revoke Admin sessions.");
  }

  const result = await prisma.session.deleteMany({
    where: { userId },
  });

  await writeAuditLog({
    actorId: actor.id,
    action: "REVOKE_STAFF_SESSIONS",
    entityType: "USER",
    entityId: userId,
    details: {
      revokedCount: result.count,
    },
  });

  revalidatePath("/admin/users");

  return {
    success: true,
    revokedCount: result.count,
  };
}

export async function deleteStaffAccount(userId: string) {
  const actor = await requirePermission("users.delete");

  if (!userId) {
    throw new Error("Staff account not found.");
  }

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  });

  if (!target) {
    throw new Error("Staff account not found.");
  }

  if (target.id === actor.id) {
    throw new Error("You cannot delete your own account.");
  }

  if (["OWNER", "ADMIN"].includes(target.role)) {
    throw new Error("Privileged accounts cannot be deleted here.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "DELETE_STAFF",
        entityType: "USER",
        entityId: target.id,
        details: {
          name: target.name,
          email: target.email,
          role: target.role,
        },
      },
    });

    await tx.user.delete({
      where: { id: target.id },
    });
  });

  revalidatePath("/admin/users");

  return { success: true };
}

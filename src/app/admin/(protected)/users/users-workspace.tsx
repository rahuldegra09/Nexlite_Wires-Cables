
"use client";

import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react";

import {
  Search,
  Plus,
  Users,
  UserCheck,
  UserX,
  X,
  Save,
  KeyRound,
  Power,
  RefreshCw,
  Loader2,
  Shield,
  Pencil,
  ShieldCheck,
  UserPlus,
  Activity,
  Check,
  LockKeyhole,
  Trash2,
} from "lucide-react";

import type {
  PermissionDefinition,
} from "@/lib/permission-types";
import { notifyAdminError } from "@/components/admin/dashboard-action-feedback";

import {
  createStaffAccount,
  getStaffUsers,
  saveStaffPermissions,
  updateStaffDetails,
  setStaffDisabled,
  resetStaffPassword,
  revokeStaffSessions,
  deleteStaffAccount,
} from "./actions";
import { useBusyIndicator } from "@/components/admin/busy-indicator";

// ==========================================
// TYPES
// ==========================================

type StaffUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  disabled: boolean;
  createdAt: string;
  permissions: {
    key: string;
    allowed: boolean;
  }[];
  _count: {
    sessions: number;
  };
};

type Props = {
  initialUsers: StaffUser[];
  permissionCatalog: PermissionDefinition[];
  access: {
    actorId: string;
    canCreate: boolean;
    canEdit: boolean;
    canDisable: boolean;
    canDelete: boolean;
    canManagePermissions: boolean;
    canResetPassword: boolean;
    canRevokeSessions: boolean;
  };
};

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function UsersWorkspace({
  initialUsers,
  permissionCatalog,
  access,
}: Props) {
  const [users, setUsers] = useState<StaffUser[]>(initialUsers);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "DISABLED">("ALL");

  const [selected, setSelected] = useState<StaffUser | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<StaffUser | null>(null);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [busy, startTransition] = useTransition();
  useBusyIndicator(busy);

  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [editName, setEditName] = useState("");

  const [permissionState, setPermissionState] = useState<
    Record<string, boolean>
  >({});

  const [newPassword, setNewPassword] = useState("");

  const permissionModules = useMemo(() => {
    const groups = new Map<string, {
      label: string;
      permissions: PermissionDefinition[];
    }>();

    for (const permission of permissionCatalog) {
      const group = groups.get(permission.module) ?? {
        label: permission.moduleLabel,
        permissions: [],
      };
      group.permissions.push(permission);
      groups.set(permission.module, group);
    }

    return [...groups.entries()].map(([key, group]) => ({
      key,
      ...group,
    }));
  }, [permissionCatalog]);

  // ========================================
  // FILTER STAFF
  // ========================================

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return users.filter((user: StaffUser) => {
      const matchesQuery =
        !query ||
        user.name.toLowerCase().includes(query) ||
        user.email.toLowerCase().includes(query) ||
        user.role.toLowerCase().includes(query);
      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" && !user.disabled) ||
        (statusFilter === "DISABLED" && user.disabled);

      return matchesQuery && matchesStatus;
    });
  }, [users, search, statusFilter]);

  const activeCount = users.filter(
    (user: StaffUser) => !user.disabled,
  ).length;

  const disabledCount = users.filter(
    (user: StaffUser) => user.disabled,
  ).length;
  const staffCount = users.filter(
    (user: StaffUser) => user.role !== "OWNER" && user.role !== "ADMIN",
  ).length;

  // ========================================
  // NOTIFICATIONS
  // ========================================

  function notifySuccess(text: string) {
    setError("");
    setMessage(text);
  }

  function notifyError(err: unknown) {
    setMessage("");

    const message = err instanceof Error ? err.message : "Something went wrong.";
    setError(message);
    notifyAdminError(message);
  }

  // ========================================
  // OPEN PERMISSION EDITOR
  // ========================================

  function openPermissions(user: StaffUser) {
    setSelected(user);

    const values: Record<string, boolean> = {};

    for (const permission of permissionCatalog) {
      values[permission.key] = false;
    }

    for (const item of user.permissions) {
      values[item.key] = item.allowed;
    }

    setPermissionState(values);
    setError("");
    setMessage("");
  }

  // ========================================
  // TOGGLE PERMISSION
  // ========================================

  function togglePermission(key: string) {
    setPermissionState((old) => ({
      ...old,
      [key]: !old[key],
    }));
  }

  function toggleModulePermissions(
    permissions: PermissionDefinition[],
    allowed: boolean,
  ) {
    setPermissionState((old) => {
      const next = { ...old };
      for (const permission of permissions) {
        next[permission.key] = allowed;
      }
      return next;
    });
  }

  // ========================================
  // CREATE STAFF
  // ========================================

  function handleCreate(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    const data = new FormData();

    data.set("name", formName);
    data.set("email", formEmail);
    data.set("password", formPassword);

    startTransition(async () => {
      try {
        const created = await createStaffAccount(data);

        const updated = await getStaffUsers();

        setUsers(updated as StaffUser[]);

        setShowCreate(false);

        setFormName("");
        setFormEmail("");
        setFormPassword("");

        notifySuccess("Staff account created successfully.");
        const newUser = updated.find(
          (user: StaffUser) => user.id === created.userId,
        );
        if (newUser && access.canManagePermissions) {
          openPermissions(newUser);
        }
      } catch (err) {
        notifyError(err);
      }
    });
  }

  // ========================================
  // SAVE PERMISSIONS
  // ========================================

  function handleSavePermissions() {
    if (!selected) return;

    const changes = permissionCatalog.map(({ key }) => ({
      key,
      allowed: Boolean(permissionState[key]),
    }));

    startTransition(async () => {
      try {
        await saveStaffPermissions(selected.id, changes);

        const updated = await getStaffUsers();

        setUsers(updated as StaffUser[]);

        setSelected(null);
        setPermissionState({});

        notifySuccess("Permissions updated successfully.");
      } catch (err) {
        notifyError(err);
      }
    });
  }

  function handleEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;

    const name = editName.trim();
    if (name.length < 2 || name.length > 120) {
      notifyError(new Error("Enter a name between 2 and 120 characters."));
      return;
    }

    const data = new FormData();
    data.set("name", name);

    startTransition(async () => {
      try {
        await updateStaffDetails(editing.id, data);
        setUsers((old) =>
          old.map((user) =>
            user.id === editing.id ? { ...user, name } : user,
          ),
        );
        setEditing(null);
        notifySuccess("User details updated.");
      } catch (err) {
        notifyError(err);
      }
    });
  }

  // ========================================
  // ENABLE / DISABLE ACCOUNT
  // ========================================

  function handleDisable(user: StaffUser) {
    const next = !user.disabled;

    const confirmed = window.confirm(
      next
        ? `Disable ${user.name}'s account? Their active sessions will be revoked.`
        : `Enable ${user.name}'s account?`,
    );

    if (!confirmed) return;

    startTransition(async () => {
      try {
        await setStaffDisabled(user.id, next);

        setUsers((old: StaffUser[]) =>
          old.map((item: StaffUser) =>
            item.id === user.id
              ? { ...item, disabled: next, _count: {
                  ...item._count,
                  sessions: next ? 0 : item._count.sessions,
                } }
              : item,
          ),
        );

        notifySuccess(
          next
            ? "Account disabled."
            : "Account enabled.",
        );
      } catch (err) {
        notifyError(err);
      }
    });
  }

  // ========================================
  // RESET PASSWORD
  // ========================================

  function handlePasswordReset(user: StaffUser) {
    const password = newPassword.trim();

    if (password.length < 8 || password.length > 128) {
      notifyError(
        new Error(
          "Password must contain 8 to 128 characters.",
        ),
      );

      return;
    }

    const confirmed = window.confirm(
      `Reset the password for ${user.name}? All existing sessions will be revoked.`,
    );

    if (!confirmed) return;

    startTransition(async () => {
      try {
        await resetStaffPassword(user.id, password);

        setNewPassword("");
        setSelected(null);

        notifySuccess("Password reset successfully.");
      } catch (err) {
        notifyError(err);
      }
    });
  }

  // ========================================
  // REVOKE SESSIONS
  // ========================================

  function handleRevoke(user: StaffUser) {
    const confirmed = window.confirm(
      `Revoke all active sessions for ${user.name}?`,
    );

    if (!confirmed) return;

    startTransition(async () => {
      try {
        const result = await revokeStaffSessions(user.id);

        setUsers((old: StaffUser[]) =>
          old.map((item: StaffUser) =>
            item.id === user.id
              ? {
                  ...item,
                  _count: {
                    ...item._count,
                    sessions: 0,
                  },
                }
              : item,
          ),
        );

        notifySuccess(
          `${result.revokedCount} session(s) revoked.`,
        );
      } catch (err) {
        notifyError(err);
      }
    });
  }

  function handleDelete(user: StaffUser) {
    const confirmed = window.confirm(
      `Permanently delete ${user.name} (${user.email})? Their account, permissions, and sessions will be removed. Business records will be kept, but the account cannot be restored.`,
    );

    if (!confirmed) return;

    startTransition(async () => {
      try {
        await deleteStaffAccount(user.id);
        setUsers((old) => old.filter((item) => item.id !== user.id));
        notifySuccess(`${user.name}'s account was deleted.`);
      } catch (err) {
        notifyError(err);
      }
    });
  }

  function renderUserActions(user: StaffUser) {
    const isProtected = user.role === "OWNER" || user.role === "ADMIN";
    const canEditUser = access.canEdit && !isProtected;
    const canManageUserPermissions =
      access.canManagePermissions && user.id !== access.actorId && !isProtected;
    const canToggleAccount =
      access.canDisable && user.id !== access.actorId && !isProtected;
    const canDeleteUser =
      access.canDelete && user.id !== access.actorId && !isProtected;
    const canRevokeUserSessions = access.canRevokeSessions && !isProtected;
    const canResetUserPassword = access.canResetPassword && !isProtected;
    const hasActions =
      canEditUser ||
      canManageUserPermissions ||
      canToggleAccount ||
      canDeleteUser ||
      canRevokeUserSessions ||
      canResetUserPassword;

    if (!hasActions) {
      return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          <ShieldCheck size={14} />
          {isProtected ? "Protected account" : "View only"}
        </span>
      );
    }

    const actionClass =
      "inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300 dark:focus-visible:ring-offset-slate-950 motion-reduce:transition-none motion-reduce:hover:transform-none";

    return (
      <div className="flex flex-wrap items-center justify-end gap-2">
        {canEditUser && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setEditing(user);
              setEditName(user.name);
            }}
            title="Edit user details"
            aria-label={`Edit ${user.name}`}
            className={actionClass}
          >
            <Pencil size={16} />
          </button>
        )}

        {canManageUserPermissions && (
          <button
            type="button"
            disabled={busy}
            onClick={() => openPermissions(user)}
            title="Manage permissions"
            aria-label={`Manage permissions for ${user.name}`}
            className={`${actionClass} text-indigo-600 dark:text-indigo-300`}
          >
            <Shield size={16} />
          </button>
        )}

        {canToggleAccount && (
          <button
            type="button"
            disabled={busy}
            onClick={() => handleDisable(user)}
            title={user.disabled ? "Enable account" : "Disable account"}
            aria-label={`${user.disabled ? "Enable" : "Disable"} ${user.name}'s account`}
            className={actionClass}
          >
            <Power size={16} />
          </button>
        )}

        {canDeleteUser && (
          <button
            type="button"
            disabled={busy}
            onClick={() => handleDelete(user)}
            title="Delete account"
            aria-label={`Delete ${user.name}'s account`}
            className={`${actionClass} text-rose-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-300 dark:hover:border-rose-500/50 dark:hover:bg-rose-500/10 dark:hover:text-rose-200`}
          >
            <Trash2 size={16} />
          </button>
        )}

        {canRevokeUserSessions && (
          <button
            type="button"
            disabled={busy}
            onClick={() => handleRevoke(user)}
            title="Revoke sessions"
            aria-label={`Revoke sessions for ${user.name}`}
            className={actionClass}
          >
            <RefreshCw size={16} />
          </button>
        )}

        {canResetUserPassword && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setSelected(user);
              setNewPassword("");
              setPermissionState({});
            }}
            title="Reset password"
            aria-label={`Reset password for ${user.name}`}
            className={actionClass}
          >
            <KeyRound size={16} />
          </button>
        )}
      </div>
    );
  }

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="user-management space-y-6 pb-10">
      <header className="user-management-enter relative isolate overflow-hidden rounded-[2rem] border border-white/15 bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 px-5 py-7 text-white shadow-2xl shadow-indigo-950/20 sm:px-8 sm:py-9">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
        >
          <div className="user-management-orb absolute -right-12 -top-24 size-72 rounded-full bg-indigo-400/25 blur-3xl" />
          <div className="user-management-orb user-management-orb--delayed absolute -bottom-28 right-1/3 size-64 rounded-full bg-cyan-300/15 blur-3xl" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.14)_1px,transparent_0)] bg-[size:24px_24px] opacity-20" />
        </div>

        <div className="relative flex flex-col gap-7 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-bold tracking-[0.18em] text-indigo-100 backdrop-blur">
              <ShieldCheck size={14} className="text-cyan-300" />
              PEOPLE &amp; ACCESS
            </span>
            <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
              Your team, in sync.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-indigo-100/75 sm:text-base">
              Manage accounts, tailor permissions, and keep every sign-in
              secure.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 text-xs font-medium text-indigo-100/85">
              <span className="inline-flex items-center gap-2">
                <span className="user-management-pulse size-2 rounded-full bg-emerald-300" />
                {activeCount} active accounts
              </span>
              <span className="inline-flex items-center gap-2">
                <Users size={14} className="text-cyan-200" />
                {staffCount} managed team members
              </span>
            </div>
          </div>

          {access.canCreate && (
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="group inline-flex min-h-12 shrink-0 items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-cyan-200 via-indigo-100 to-white px-5 py-3 text-sm font-bold text-indigo-950 shadow-lg shadow-black/15 transition duration-200 hover:-translate-y-0.5 hover:brightness-105 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-indigo-950 motion-reduce:transition-none motion-reduce:hover:transform-none"
            >
              <UserPlus
                size={18}
                className="transition-transform duration-200 group-hover:scale-110 motion-reduce:transition-none"
              />
              Add Staff Member
            </button>
          )}
        </div>
      </header>

      {/* NOTIFICATIONS */}

      {message && (
        <div role="status" className="user-management-enter flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          <UserCheck size={18} className="mt-0.5 shrink-0" />
          {message}
        </div>
      )}

      {error && (
        <div role="alert" className="user-management-enter flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
          <UserX size={18} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {/* STATISTICS */}

      <section aria-label="Account overview" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <StatCard
          index={0}
          label="Total accounts"
          value={users.length}
          detail="All registered users"
          icon={<Users size={19} />}
          tone="indigo"
        />

        <StatCard
          index={1}
          label="Active accounts"
          value={activeCount}
          detail="Currently enabled"
          icon={<UserCheck size={19} />}
          tone="emerald"
        />

        <StatCard
          index={2}
          label="Disabled accounts"
          value={disabledCount}
          detail="Sign-in is blocked"
          icon={<UserX size={19} />}
          tone="rose"
        />

        <StatCard
          index={3}
          label="Managed staff"
          value={staffCount}
          detail="Individual access control"
          icon={<Shield size={19} />}
          tone="violet"
        />
      </section>

      {/* STAFF TABLE */}

      <section
        className="user-management-enter overflow-hidden rounded-3xl border border-white/10 bg-white shadow-xl shadow-slate-950/10 dark:border-white/10 dark:bg-slate-900"
        style={{ animationDelay: "180ms" }}
      >

        <div className="border-b border-slate-200/70 p-4 dark:border-slate-700/70 sm:p-6">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">

          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                Team accounts
              </h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {filteredUsers.length} shown
              </span>
            </div>

            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Manage account status, active sessions, and module permissions.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search users by name, email, or role"
              placeholder="Search users..."
              className="h-11 w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none transition duration-200 placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100/70 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-indigo-500 dark:focus:ring-indigo-500/15 motion-reduce:transition-none"
            />
          </div>

          <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800" role="group" aria-label="Filter users by account status">
            {([
              ["ALL", "All"],
              ["ACTIVE", "Active"],
              ["DISABLED", "Disabled"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={statusFilter === value}
                onClick={() => setStatusFilter(value)}
                className={`min-h-9 flex-1 rounded-lg px-3 text-xs font-semibold transition duration-200 sm:flex-none motion-reduce:transition-none ${
                  statusFilter === value
                    ? "bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white"
                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          </div>
          </div>
        </div>

        {filteredUsers.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300">
              <Search size={24} />
            </span>
            <h3 className="font-semibold text-slate-900 dark:text-white">
              No matching accounts
            </h3>
            <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
              Try a different name, email, role, or account-status filter.
            </p>
            {(search || statusFilter !== "ALL") && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("ALL");
                }}
                className="mt-4 rounded-lg px-3 py-2 text-sm font-semibold text-indigo-600 transition hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-500/10"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <>
        <div className="hidden overflow-x-auto lg:block">

          <table className="w-full min-w-[850px] text-left text-sm">

            <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500 dark:bg-slate-950 dark:text-slate-400">
              <tr>
                <th scope="col" className="px-5 py-4">Team member</th>
                <th scope="col" className="px-5 py-4">Role & access</th>
                <th scope="col" className="px-5 py-4">Account</th>
                <th scope="col" className="px-5 py-4">Sessions</th>
                <th scope="col" className="px-5 py-4">Joined</th>
                <th scope="col" className="px-5 py-4 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">

              {filteredUsers.map((user: StaffUser, index) => {
                const isProtected = user.role === "OWNER" || user.role === "ADMIN";
                const grants = user.permissions.filter(({ allowed }) => allowed).length;
                return (
                <tr
                  key={user.id}
                  className="user-management-row transition-colors hover:bg-indigo-50/60 dark:hover:bg-indigo-500/5"
                  style={{ animationDelay: `${Math.min(index, 10) * 35}ms` }}
                >

                  <td className="px-5 py-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={user.name} />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900 dark:text-white">
                          {user.name}
                        </p>
                        <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                          {user.email}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-5 py-4">
                    <span className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                      isProtected
                        ? "bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300"
                        : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    }`}>
                      {isProtected && <ShieldCheck size={13} />}
                      {user.role}
                    </span>
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                      {isProtected ? "Full system access" : `${grants} permission${grants === 1 ? "" : "s"} granted`}
                    </p>
                  </td>

                  <td className="px-5 py-4">
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                        user.disabled
                          ? "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"
                          : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                      }`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${user.disabled ? "bg-rose-500" : "bg-emerald-500"}`} />
                      {user.disabled ? "Disabled" : "Active"}
                    </span>
                  </td>

                  <td className="px-5 py-4 text-slate-600 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Activity size={14} className="text-slate-400" />
                      {user._count.sessions}
                    </span>
                  </td>

                  <td className="px-5 py-4 text-xs text-slate-500 dark:text-slate-400">
                    {new Date(user.createdAt).toLocaleDateString("en-IN", {
                      timeZone: "Asia/Kolkata",
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </td>

                  <td className="px-5 py-4">
                    {renderUserActions(user)}
                  </td>

                </tr>
                );
              })}

            </tbody>
          </table>

        </div>

        <div className="divide-y divide-slate-100 lg:hidden dark:divide-slate-800">
          {filteredUsers.map((user: StaffUser, index) => {
            const isProtected = user.role === "OWNER" || user.role === "ADMIN";
            const grants = user.permissions.filter(({ allowed }) => allowed).length;
            return (
              <article
                key={user.id}
                className="user-management-enter space-y-4 border-b border-slate-200 p-4 transition-colors last:border-b-0 hover:bg-indigo-50/60 dark:border-slate-800 dark:hover:bg-indigo-500/5 motion-reduce:transition-none"
                style={{ animationDelay: `${Math.min(index, 10) * 45}ms` }}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={user.name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900 dark:text-white">
                      {user.name}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {user.email}
                    </p>
                  </div>
                  <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    user.disabled
                      ? "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"
                      : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                  }`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${user.disabled ? "bg-rose-500" : "bg-emerald-500"}`} />
                    {user.disabled ? "Disabled" : "Active"}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-bold ${
                    isProtected
                      ? "bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300"
                      : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  }`}>
                    {isProtected && <ShieldCheck size={13} />}
                    {user.role}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {isProtected ? "Full system access" : `${grants} permission${grants === 1 ? "" : "s"}`}
                  </span>
                  <span className="ml-auto inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                    <Activity size={14} />
                    {user._count.sessions} sessions
                  </span>
                </div>
                <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Joined {new Date(user.createdAt).toLocaleDateString("en-IN", {
                      timeZone: "Asia/Kolkata",
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                  {renderUserActions(user)}
                </div>
              </article>
            );
          })}
        </div>
          </>
        )}
      </section>

      {/* CREATE STAFF MODAL */}

      {showCreate && (
        <Modal
          title="Create Staff Account"
          onClose={() => setShowCreate(false)}
        >
          <form onSubmit={handleCreate} className="space-y-4">

            <Field label="Full Name">
              <input
                required
                minLength={2}
                value={formName}
                onChange={(event) => setFormName(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-indigo-500 dark:focus:ring-indigo-500/15 motion-reduce:transition-none"
                placeholder="Staff member name"
              />
            </Field>

            <Field label="Email Address">
              <input
                required
                type="email"
                value={formEmail}
                onChange={(event) => setFormEmail(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-indigo-500 dark:focus:ring-indigo-500/15 motion-reduce:transition-none"
                placeholder="Staff email address"
              />
            </Field>

            <Field label="Temporary Password">
              <input
                required
                minLength={8}
                maxLength={128}
                type="password"
                value={formPassword}
                onChange={(event) => setFormPassword(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-indigo-500 dark:focus:ring-indigo-500/15 motion-reduce:transition-none"
                placeholder="Minimum 8 characters"
              />
            </Field>

            <p className="rounded-xl border border-indigo-100 bg-indigo-50 p-3 text-xs leading-5 text-indigo-800 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200">
              New accounts start without module access. Grant only the
              permissions this user needs after creating the account.
            </p>

            <button
              disabled={busy}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none"
            >
              {busy ? (
                <Loader2 className="animate-spin" size={17} />
              ) : (
                <Plus size={17} />
              )}
              Create Account
            </button>

          </form>
        </Modal>
      )}

      {/* PERMISSION EDITOR */}

      {selected &&
        access.canManagePermissions &&
        selected.role !== "OWNER" &&
        selected.role !== "ADMIN" &&
        Object.keys(permissionState).length > 0 && (
          <Modal
            title={`Permissions — ${selected.name}`}
            onClose={() => {
              setSelected(null);
              setPermissionState({});
            }}
            wide
          >

            <div className="space-y-5">

              <div className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50 to-violet-50 p-4 dark:border-indigo-900/60 dark:from-indigo-950/40 dark:to-violet-950/30">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Individual access for {selected.role}
                </p>

                <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">
                  Grant every permission in a module with one click, or select
                  actions individually. Changes take effect on the user&apos;s
                  next request.
                </p>
              </div>

              <div className="max-h-[55vh] space-y-4 overflow-y-auto pr-1">

                {permissionModules.map((module) => {
                  const grantedCount = module.permissions.filter(
                    (permission) => permissionState[permission.key],
                  ).length;
                  const allGranted =
                    grantedCount === module.permissions.length;

                  return (
                      <section
                        key={module.key}
                        className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-lg dark:border-slate-700 dark:bg-slate-900 motion-reduce:transition-none motion-reduce:hover:transform-none"
                      >
                        <div className="flex flex-col gap-3 border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white px-4 py-3 dark:border-slate-800 dark:from-slate-950/80 dark:to-slate-900 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex items-center gap-3">
                            <span className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                              allGranted
                                ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                                : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300"
                            }`}>
                              <LockKeyhole size={17} />
                            </span>
                            <div>
                              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                {module.label}
                              </h3>
                              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                {grantedCount} of {module.permissions.length} permissions granted
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            aria-pressed={allGranted}
                            aria-label={`${allGranted ? "Revoke all" : "Grant all"} ${module.label} permissions`}
                            onClick={() =>
                              toggleModulePermissions(
                                module.permissions,
                                !allGranted,
                              )
                            }
                            className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 motion-reduce:transition-none ${
                              allGranted
                                ? "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300 dark:hover:bg-indigo-500/20 dark:focus-visible:ring-offset-slate-900"
                                : "border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300 dark:focus-visible:ring-offset-slate-900"
                            }`}
                          >
                            {allGranted ? <Check size={15} /> : <Plus size={15} />}
                            {allGranted ? "Revoke all" : "Grant all"}
                          </button>
                        </div>

                        <div className="grid grid-cols-1 gap-2.5 p-3 sm:grid-cols-2 sm:p-4">
                          {module.permissions.map((permission) => {
                            const granted = Boolean(
                              permissionState[permission.key],
                            );
                            return (
                              <label
                                key={permission.key}
                                className={`flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 transition duration-200 motion-reduce:transition-none ${
                                  granted
                                    ? "border-indigo-200 bg-indigo-50/70 dark:border-indigo-500/30 dark:bg-indigo-500/10"
                                    : "border-slate-100 bg-white hover:border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:hover:bg-slate-800/60"
                                }`}
                              >
                                <span className={`text-sm font-medium ${
                                  granted
                                    ? "text-indigo-900 dark:text-indigo-100"
                                    : "text-slate-700 dark:text-slate-200"
                                }`}>
                                  {permission.label}
                                </span>
                                <input
                                  type="checkbox"
                                  checked={granted}
                                  onChange={() =>
                                    togglePermission(permission.key)
                                  }
                                  className="h-4 w-4 shrink-0 accent-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                                />
                              </label>
                            );
                          })}
                        </div>
                      </section>
                  );
                })}

              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleSavePermissions}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none"
              >
                {busy ? (
                  <Loader2 className="animate-spin" size={17} />
                ) : (
                  <Save size={17} />
                )}
                Save Individual Permissions
              </button>

            </div>
          </Modal>
        )}

      {/* PASSWORD RESET MODAL */}

      {editing && access.canEdit && (
        <Modal
          title={`Edit user — ${editing.name}`}
          onClose={() => setEditing(null)}
        >
          <form onSubmit={handleEdit} className="space-y-4">
            <Field label="Full Name">
              <input
                required
                minLength={2}
                maxLength={120}
                value={editName}
                onChange={(event) => setEditName(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-indigo-500 dark:focus:ring-indigo-500/15 motion-reduce:transition-none"
              />
            </Field>
            <button
              disabled={busy}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none"
            >
              {busy ? <Loader2 className="animate-spin" size={17} /> : <Save size={17} />}
              Save User
            </button>
          </form>
        </Modal>
      )}

      {selected &&
        access.canResetPassword &&
        selected.role !== "OWNER" &&
        selected.role !== "ADMIN" &&
        Object.keys(permissionState).length === 0 && (
          <Modal
            title={`Reset Password — ${selected.name}`}
            onClose={() => setSelected(null)}
          >

            <div className="space-y-4">

              <Field label="New Password">
                <input
                  type="password"
                  minLength={8}
                  maxLength={128}
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-indigo-500 dark:focus:ring-indigo-500/15 motion-reduce:transition-none"
                  placeholder="Enter new password"
                />
              </Field>

              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200">
                All existing sessions for this staff member will be revoked.
              </p>

              <button
                type="button"
                disabled={busy}
                onClick={() => handlePasswordReset(selected)}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none"
              >
                {busy ? (
                  <Loader2 className="animate-spin" size={17} />
                ) : (
                  <KeyRound size={17} />
                )}
                Reset Password
              </button>

            </div>

          </Modal>
        )}

    </div>
  );
}

// ==========================================
// STAT CARD
// ==========================================

function StatCard({
  index,
  label,
  value,
  detail,
  icon,
  tone,
}: {
  index: number;
  label: string;
  value: number;
  detail: string;
  icon: React.ReactNode;
  tone: "indigo" | "emerald" | "rose" | "violet";
}) {
  const toneClasses = {
    indigo: {
      icon: "bg-indigo-500/15 text-indigo-300 ring-indigo-400/20",
      accent: "from-indigo-400 via-violet-400 to-cyan-300",
    },
    emerald: {
      icon: "bg-emerald-500/15 text-emerald-300 ring-emerald-400/20",
      accent: "from-emerald-400 via-teal-300 to-cyan-300",
    },
    rose: {
      icon: "bg-rose-500/15 text-rose-300 ring-rose-400/20",
      accent: "from-rose-400 via-pink-400 to-orange-300",
    },
    violet: {
      icon: "bg-violet-500/15 text-violet-300 ring-violet-400/20",
      accent: "from-violet-400 via-fuchsia-400 to-indigo-300",
    },
  }[tone];

  return (
    <div
      className="user-management-enter group relative overflow-hidden rounded-2xl border border-white/10 bg-white p-5 shadow-lg shadow-slate-950/5 transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-indigo-950/10 dark:border-white/10 dark:bg-slate-900 motion-reduce:transition-none motion-reduce:hover:transform-none"
      style={{ animationDelay: `${index * 80}ms` }}
    >
      <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${toneClasses.accent}`} />
      <div className="absolute -right-10 -top-12 size-28 rounded-full bg-indigo-400/5 blur-2xl transition duration-300 group-hover:scale-150 group-hover:bg-indigo-400/10 motion-reduce:transition-none" />
      <div className="relative flex min-h-24 items-start justify-between gap-3">
        <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
          {label}
        </p>
        <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          {value}
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {detail}
        </p>
        </div>
        <span className={`rounded-2xl p-3 ring-1 transition duration-300 group-hover:scale-110 ${toneClasses.icon} motion-reduce:transition-none`}>
        {icon}
        </span>
      </div>
    </div>
  );
}

function Avatar({ name }: { name: string }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();

  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-500 text-sm font-bold text-white shadow-lg shadow-indigo-500/20 ring-2 ring-white/70 dark:ring-white/10">
      {initials || "U"}
    </span>
  );
}

// ==========================================
// FORM FIELD
// ==========================================

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-2">

      <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
        {label}
      </span>

      {children}

    </label>
  );
}

// ==========================================
// MODAL
// ==========================================

function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const titleId = useId();
  const closeRef = useRef(onClose);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previousActiveElement =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = requestAnimationFrame(() => {
      setVisible(true);
      const dialog = dialogRef.current;
      const initialFocus =
        dialog?.querySelector<HTMLElement>("input:not([disabled])") ??
        dialog?.querySelector<HTMLElement>(
          'button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
      (initialFocus ?? dialog)?.focus();
    });
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeRef.current();
        return;
      }

      if (event.key !== "Tab") return;
      const dialog = dialogRef.current;
      const focusable = dialog?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length || !dialog) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      if (previousActiveElement?.isConnected) previousActiveElement.focus();
    };
  }, []);

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm transition-opacity duration-200 sm:p-6 motion-reduce:transition-none ${
        visible ? "opacity-100" : "opacity-0"
      }`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        ref={dialogRef}
        className={`max-h-[92dvh] w-full overflow-hidden rounded-2xl border border-white/50 bg-white shadow-2xl shadow-slate-950/30 transition-all duration-300 ease-out dark:border-slate-700 dark:bg-slate-900 ${
          visible ? "translate-y-0 scale-100 opacity-100" : "translate-y-3 scale-[0.98] opacity-0"
        } motion-reduce:transition-none ${
          wide ? "max-w-3xl" : "max-w-lg"
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 id={titleId} className="font-semibold text-slate-900 dark:text-white">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white motion-reduce:transition-none"
          >
            <X size={18} />
          </button>
        </div>
        <div className="max-h-[calc(92dvh-65px)] overflow-y-auto p-4 sm:p-5">
          {children}
        </div>
      </div>
    </div>
  );
}

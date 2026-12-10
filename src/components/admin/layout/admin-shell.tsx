
"use client";

import {
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import AdminSidebar from "./admin-sidebar";
import AdminTopbar from "./admin-topbar";
import DashboardActionFeedback from "../dashboard-action-feedback";
import type { AdminNotification } from "@/lib/admin-notifications";

type AdminTheme = "dark" | "light";
const ADMIN_THEME_KEY = "nexan-admin-theme";
const ADMIN_THEME_EVENT = "nexan-admin-theme-change";

function getAdminTheme(): AdminTheme {
  return window.localStorage.getItem(ADMIN_THEME_KEY) === "light"
    ? "light"
    : "dark";
}

function getServerAdminTheme(): AdminTheme {
  return "dark";
}

function subscribeToAdminTheme(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(ADMIN_THEME_EVENT, onChange);

  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(ADMIN_THEME_EVENT, onChange);
  };
}

function saveAdminTheme(theme: AdminTheme) {
  window.localStorage.setItem(ADMIN_THEME_KEY, theme);
  window.dispatchEvent(new Event(ADMIN_THEME_EVENT));
}

type AdminShellProps = {
  children: ReactNode;
  userName: string;
  userRole: string;
  permissions: string[];
  notifications: AdminNotification[];
};

export default function AdminShell({
  children,
  userName,
  userRole,
  permissions,
  notifications,
}: AdminShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const theme = useSyncExternalStore(
    subscribeToAdminTheme,
    getAdminTheme,
    getServerAdminTheme,
  );

  return (
    <div
      className="admin-glass relative min-h-screen text-slate-900"
      data-theme={theme}
    >
      <DashboardActionFeedback>
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10 bg-cover bg-center bg-no-repeat"
          style={{
            backgroundImage:
              theme === "dark"
                ? 'linear-gradient(180deg, rgb(8 11 18 / 42%), rgb(9 12 20 / 60%)), url("/admin-glass-background.svg")'
                : 'linear-gradient(180deg, rgb(248 250 252 / 92%), rgb(248 250 252 / 96%)), url("/admin-glass-background.svg")',
          }}
        />
        <AdminSidebar
          collapsed={collapsed}
          mobileOpen={mobileOpen}
          permissions={permissions}
          onToggle={() => setCollapsed((value) => !value)}
          onClose={() => setMobileOpen(false)}
        />

        <div
          className={`min-h-screen flex flex-col transition-[margin] duration-300 ${
            collapsed ? "lg:ml-[76px]" : "lg:ml-[250px]"
          }`}
        >
          <AdminTopbar
            userName={userName}
            userRole={userRole}
            notifications={notifications}
            canAdjustInventory={permissions.includes("inventory.adjust")}
            theme={theme}
            onToggleTheme={() =>
              saveAdminTheme(theme === "dark" ? "light" : "dark")
            }
            onMenuClick={() => setMobileOpen(true)}
          />

          <main className="flex-1 min-w-0 p-2 sm:p-2 xl:p-3">
            {children}
          </main>

          <footer className="px-6 py-4 text-xs text-slate-500 dark:text-slate-400">
            © {new Date().getFullYear()} Nexlite Warehouse Management
          </footer>
        </div>
      </DashboardActionFeedback>
    </div>
  );
}

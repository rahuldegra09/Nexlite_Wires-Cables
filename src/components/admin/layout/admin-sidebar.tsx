"use client";
import Image from "next/image";
import Link from "next/link";
import { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import nexlogo from "@/assets/nex logo.png";
import {
  LayoutDashboard,
  Package,
  CreditCardReader,
  Truck,
  ShoppingCart,
  ChartNoAxesCombined,
  Wallet,
  ShieldCheck,
  Building2,
  ChevronLeft,
  ChevronDown,
  Menu,
  LoaderCircle,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";

type Props = {
  collapsed: boolean;
  mobileOpen: boolean;
  permissions: string[];
  onToggle: () => void;
  onClose: () => void;
};

type NavigationLink = {
  label: string;
  href: string;
  permission: string;
};
type NavigationItem =
  | {
      label: string;
      href: string;
      icon: LucideIcon;
      permission: string;
    }
  | { label: string; icon: LucideIcon; children: NavigationLink[] };

const navigation: NavigationItem[] = [
  {
    label: "Dashboard",
    href: "/admin/dashboard",
    icon: LayoutDashboard,
    permission: "dashboard.view",
  },
  {
    label: "Inventory",
    icon: Package,
    children: [
      { label: "Products", href: "/admin/inventory", permission: "inventory.view" },
      { label: "Add Stock", href: "/admin/inventory/add-stock", permission: "inventory.create" },
      { label: "Categories", href: "/admin/inventory/categories", permission: "inventory.edit" },
    ],
  },
  { label: "Suppliers", href: "/admin/suppliers", icon: Truck, permission: "suppliers.view" },
  {
    label: "Sales",
    icon: CreditCardReader,
    children: [
      { label: "All Sales", href: "/admin/sales", permission: "sales.view" },
      { label: "Add Sale", href: "/admin/sales/add-sale", permission: "sales.create" },
      { label: "Payments", href: "/admin/sales/payments", permission: "sales.edit" },
      { label: "Quotations", href: "/admin/sales/quotations", permission: "sales.view" },
    ],
  },
  {
    label: "Purchases",
    icon: ShoppingCart,
    children: [
      { label: "All Purchases", href: "/admin/purchases", permission: "purchases.view" },
      { label: "Add Purchase", href: "/admin/purchases/add-purchase", permission: "purchases.create" },
      { label: "Payments", href: "/admin/purchases/payments", permission: "purchases.edit" },
      { label: "Catalogue", href: "/admin/purchases/catalogue", permission: "purchases.view" },
    ],
  },
  {
    label: "Salary",
    icon: Wallet,
    children: [
      { label: "Salary Dashboard", href: "/admin/salary", permission: "salary.payroll.view" },
      { label: "Daily Attendance", href: "/admin/salary/attendance", permission: "salary.attendance.view" },
      { label: "Employees", href: "/admin/salary/employees", permission: "salary.employees.view" },
    ],
  },
  { label: "Reports", href: "/admin/reports", icon: ChartNoAxesCombined, permission: "reports.view" },
  { label: "Company Profile", href: "/admin/profile", icon: Building2, permission: "profile.view" },
  {
    label: "User Management",
    href: "/admin/users",
    icon: ShieldCheck,
    permission: "users.view",
  },
];

function NavigationPendingIndicator() {
  const { pending } = useLinkStatus();

  return (
    <span
      aria-hidden="true"
      className="grid size-4 shrink-0 place-items-center"
    >
      {pending && <LoaderCircle size={14} className="animate-spin" />}
    </span>
  );
}

export default function AdminSidebar({
  collapsed,
  mobileOpen,
  permissions,
  onToggle,
  onClose,
}: Props) {
  const pathname = usePathname();
  const permissionSet = new Set(permissions);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(
    {},
  );

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close sidebar overlay"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-950/20 backdrop-blur-sm lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-white/70 bg-white/90 text-slate-700 transition-all duration-300 dark:border-white/10 dark:bg-slate-950/75 dark:text-slate-100
          ${collapsed ? "lg:w-[76px]" : "lg:w-[250px]"}
          w-[250px]
          ${mobileOpen ? "translate-x-0" : "-translate-x-full"}
          lg:translate-x-0`}
      >
        {/* BRAND */}
        <div className="h-[76px] flex items-center justify-between border-b border-white/70 px-5 dark:border-white/10">
          <Link
            href="/"
            onClick={onClose}
            className="flex items-center gap-3 min-w-0"
          >
            <div className=" rounded-xl  flex items-center justify-center ">
              <Image
                src={nexlogo}
                alt="NEXLITE Wires & Cables"
                priority
                className="h-auto w-24 sm:w-28 md:w-32 lg:w-30 xl:w-30 object-contain"
              />
            </div>

            {!collapsed && (
              <span className="text-[21px] font-bold tracking-tight text-slate-950 dark:text-white">
                Nexlite
              </span>
            )}
          </Link>

          
        </div>

        {/* NAVIGATION */}
        <nav className="flex-1 overflow-y-auto px-3 py-5">
          {!collapsed && (
            <p className="px-3 mb-3 text-[10px] font-bold tracking-[0.16em] text-slate-400">
              WAREHOUSE MANAGEMENT
            </p>
          )}

          <div className="space-y-1">
            {navigation.map((item) => {
              const Icon = item.icon;
              if ("children" in item) {
                const visibleChildren = item.children.filter((child) =>
                  permissionSet.has(child.permission),
                );
                if (visibleChildren.length === 0) return null;

                const activeChild = visibleChildren.some(
                  (child) => pathname === child.href.split("?")[0],
                );
                const expanded =
                  expandedGroups[item.label] ?? activeChild;

                return (
                  <div key={item.label}>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedGroups((groups) => ({
                          ...groups,
                          [item.label]: !expanded,
                        }))
                      }
                      aria-expanded={expanded}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-[13px] font-medium transition-all ${
                        activeChild
                          ? "bg-white text-indigo-700 dark:border dark:border-white/10 dark:bg-slate-800 dark:text-indigo-300"
                            : "text-slate-500 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                      }`}
                      title={collapsed ? item.label : undefined}
                    >
                      <Icon size={18} className="shrink-0" />
                      {!collapsed && (
                        <>
                          <span className="flex-1">{item.label}</span>
                          <ChevronDown
                            size={15}
                            className={`transition-transform ${
                              expanded ? "rotate-180" : ""
                            }`}
                          />
                        </>
                      )}
                    </button>

                    {!collapsed && expanded && (
                      <div className="ml-5 mt-1 space-y-1 border-l border-slate-200 pl-3 dark:border-white/10">
                        {visibleChildren.map((child) => {
                          const active =
                            pathname === child.href ||
                            pathname.startsWith(`${child.href}/`);

                          return (
                            <Link
                              key={child.label}
                              href={child.href}
                              onClick={onClose}
                              className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-xs font-medium transition ${
                                active
                                  ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-400/10 dark:text-indigo-300"
                                  : "text-slate-500 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                              }`}
                            >
                              <span>{child.label}</span>
                              <NavigationPendingIndicator />
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

              if (!permissionSet.has(item.permission)) return null;

              const active =
                pathname === item.href ||
                (item.href !== "/admin/dashboard" &&
                  pathname.startsWith(`${item.href}/`));

              const classes = `flex items-center gap-3 rounded-lg px-3 py-3 text-[13px] font-medium transition-all
                ${
                  active
                    ? "bg-white text-indigo-700 border border-slate-200 shadow-sm dark:border-white/10 dark:bg-slate-800 dark:text-indigo-300"
                    : "text-slate-500 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                }`;

              const content = (
                <>
                  <Icon
                    size={18}
                    strokeWidth={active ? 2.2 : 1.8}
                    className="shrink-0"
                  />
                  {!collapsed && (
                    <>
                      <span className="flex-1">{item.label}</span>
                      {active && (
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />
                      )}
                    </>
                  )}
                </>
              );

              return (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={onClose}
                  title={collapsed ? item.label : undefined}
                  className={classes}
                >
                  {content}
                  <NavigationPendingIndicator />
                </Link>
              );
            })}
          </div>
        </nav>

        {/* COLLAPSE */}
        <div className="hidden border-t border-slate-200/70 p-3 dark:border-white/10 lg:block">
          <button
            type="button"
            onClick={onToggle}
            className="flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-slate-500 transition hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            {collapsed ? (
              <Menu size={18} />
            ) : (
              <>
                <ChevronLeft size={17} />
                <span className="text-xs">Collapse sidebar</span>
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}

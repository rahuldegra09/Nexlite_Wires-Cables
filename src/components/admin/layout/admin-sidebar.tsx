"use client";
import Image from "next/image";
import Link from "next/link";
import { useLinkStatus } from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import nexlogo from "@/assets/nex logo.png";
import {
  LayoutDashboard,
  Package,
  CreditCardReader,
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
import {
  useRef,
  useState,
  type MouseEventHandler,
  type ReactNode,
} from "react";

type Props = {
  collapsed: boolean;
  mobileOpen: boolean;
  permissions: string[];
  theme: "dark" | "light";
  onToggle: () => void;
  onClose: () => void;
};

type NavigationLink = {
  label: string;
  href: string;
  permission: string;
  inventorySection?: "stock" | "records" | "scrap";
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
      { label: "Total Stock", href: "/admin/inventory", permission: "inventory.view", inventorySection: "stock" },
      { label: "Inventory Records", href: "/admin/inventory?tab=records", permission: "inventory.view", inventorySection: "records" },
      { label: "Scrap", href: "/admin/inventory?tab=scrap", permission: "inventory.view", inventorySection: "scrap" },
      { label: "Add Stock", href: "/admin/inventory/add-stock", permission: "inventory.create" },
      { label: "Categories", href: "/admin/inventory/categories", permission: "inventory.edit" },
    ],
  },
  {
    label: "Sales",
    icon: CreditCardReader,
    children: [
      { label: "All Sales", href: "/admin/sales", permission: "sales.view" },
      { label: "Add Sale", href: "/admin/sales/add-sale", permission: "sales.create" },
      { label: "Payments", href: "/admin/sales/payments", permission: "sales.edit" },
      { label: "Quotations", href: "/admin/sales/quotations", permission: "sales.view" },
      { label: "Customers", href: "/admin/sales/customers", permission: "customers.view" },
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
      { label: "Suppliers", href: "/admin/purchases/suppliers", permission: "suppliers.view" },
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

function NavigationPendingIndicator({ className }: { className: string }) {
  const { pending } = useLinkStatus();

  return (
    <span
      aria-hidden="true"
      className={`grid size-4 shrink-0 place-items-center ${className}`}
    >
      {pending && <LoaderCircle size={14} className="animate-spin" />}
    </span>
  );
}

function getFlyoutId(label: string) {
  return `admin-sidebar-flyout-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

function IntentPrefetchLink({
  href,
  children,
  className,
  onClick,
  prefetchOnIntent = true,
  title,
  ariaLabel,
}: {
  href: string;
  children: ReactNode;
  className: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
  prefetchOnIntent?: boolean;
  title?: string;
  ariaLabel?: string;
}) {
  const [prefetch, setPrefetch] = useState(false);
  const warmRoute = () => {
    if (prefetchOnIntent) setPrefetch(true);
  };

  return (
    <Link
      href={href}
      prefetch={prefetch}
      onPointerEnter={warmRoute}
      onFocus={warmRoute}
      onClick={onClick}
      title={title}
      aria-label={ariaLabel}
      className={className}
    >
      {children}
    </Link>
  );
}

export default function AdminSidebar({
  collapsed,
  mobileOpen,
  permissions,
  theme,
  onToggle,
  onClose,
}: Props) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const permissionSet = new Set(permissions);
  const sidebarRef = useRef<HTMLElement | null>(null);
  const [openFlyout, setOpenFlyout] = useState<{
    label: string;
    top: number;
  } | null>(null);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(
    {},
  );
  const palette =
    theme === "dark"
      ? {
          shell:
            "border-white/15 bg-slate-950/45 text-slate-100 shadow-[0_24px_70px_rgba(2,6,23,0.5)]",
          overlay: "bg-slate-950/45",
          brand: "text-white",
          brandBadge: "bg-white/10 ring-white/10",
          section: "text-slate-400",
          divider: "border-white/10",
          link:
            "border-transparent text-slate-300 hover:border-white/10 hover:bg-white/5 hover:text-white",
          activeLink:
            "border-emerald-200/20 bg-emerald-300/10 text-emerald-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]",
          icon:
            "border-white/10 bg-white/5 text-slate-300 group-hover:border-white/20 group-hover:bg-white/10 group-hover:text-white",
          activeIcon:
            "border-emerald-200/20 bg-emerald-300/15 text-emerald-100",
          childLink: "text-slate-300 hover:bg-white/5 hover:text-white",
          activeChild:
            "bg-emerald-300/10 text-emerald-100 ring-1 ring-inset ring-emerald-200/15",
          muted: "text-slate-400",
          accent: "text-emerald-100",
          pending: "text-emerald-300",
          collapse:
            "border-white/10 bg-white/5 text-white/80 hover:border-emerald-200/20 hover:bg-emerald-300/10 hover:text-emerald-100",
          flyout: "border-white/15 bg-slate-950/90",
          dot: "bg-emerald-300 shadow-[0_0_10px_rgba(110,231,183,0.85)]",
          focus:
            "focus-visible:ring-emerald-300/70 focus-visible:ring-offset-slate-950",
        }
      : {
          shell:
            "border-slate-900/10 bg-white/80 text-[#1e293b] shadow-[0_24px_70px_rgba(15,23,42,0.16)]",
          overlay: "bg-slate-950/25",
          brand: "text-[#0f172a]",
          brandBadge: "bg-slate-900/5 ring-slate-900/10",
          section: "text-[#64748b]",
          divider: "border-slate-900/10",
          link:
            "border-transparent text-[#475569] hover:border-slate-900/10 hover:bg-slate-900/5 hover:text-[#0f172a]",
          activeLink:
            "border-emerald-700/20 bg-emerald-600/10 text-[#047857] shadow-[inset_0_1px_0_rgba(15,23,42,0.06)]",
          icon:
            "border-slate-900/10 bg-slate-900/5 text-[#475569] group-hover:border-slate-900/15 group-hover:bg-slate-900/10 group-hover:text-[#0f172a]",
          activeIcon:
            "border-emerald-700/20 bg-emerald-600/10 text-[#047857]",
          childLink: "text-[#475569] hover:bg-slate-900/5 hover:text-[#0f172a]",
          activeChild:
            "bg-emerald-600/10 text-[#047857] ring-1 ring-inset ring-emerald-700/15",
          muted: "text-[#64748b]",
          accent: "text-[#047857]",
          pending: "text-[#047857]",
          collapse:
            "border-slate-900/10 bg-slate-900/5 text-[#334155] hover:border-emerald-700/20 hover:bg-emerald-600/10 hover:text-[#047857]",
          flyout: "border-slate-900/10 bg-white/95",
          dot: "bg-emerald-700",
          focus:
            "focus-visible:ring-emerald-700/70 focus-visible:ring-offset-white",
        };
  const focusStyles = `focus-visible:outline-none focus-visible:ring-2 ${palette.focus} focus-visible:ring-offset-2`;

  const isChildActive = (child: NavigationLink) => {
    const childPath = child.href.split("?")[0];
    return child.inventorySection
      ? pathname === childPath &&
          (searchParams.get("tab") ?? "stock") === child.inventorySection
      : pathname === child.href ||
          pathname.startsWith(`${child.href}/`);
  };

  const handleChildClick =
    (child: NavigationLink): MouseEventHandler<HTMLAnchorElement> =>
    (event) => {
      if (child.inventorySection && pathname === child.href.split("?")[0]) {
        event.preventDefault();
        const currentSection = searchParams.get("tab") ?? "stock";
        if (currentSection !== child.inventorySection) {
          window.history.pushState(null, "", child.href);
          window.dispatchEvent(
            new CustomEvent("nexan:inventory-section-change", {
              detail: child.inventorySection,
            }),
          );
        }
      }
      setOpenFlyout(null);
      onClose();
    };

  const showFlyout = (label: string, target: HTMLElement) => {
    const sidebar = sidebarRef.current;
    if (!sidebar) return;

    const sidebarBounds = sidebar.getBoundingClientRect();
    const targetBounds = target.getBoundingClientRect();
    const maxTop = Math.max(8, sidebarBounds.height - 220);
    const top = Math.max(
      8,
      Math.min(targetBounds.top - sidebarBounds.top, maxTop),
    );
    setOpenFlyout({ label, top });
  };

  const flyoutGroup = navigation.find(
    (item): item is Extract<NavigationItem, { children: NavigationLink[] }> =>
      "children" in item && item.label === openFlyout?.label,
  );
  const flyoutChildren =
    flyoutGroup?.children.filter((child) =>
      permissionSet.has(child.permission),
    ) ?? [];

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close sidebar overlay"
          onClick={onClose}
          className={`fixed inset-0 z-40 backdrop-blur-md lg:hidden ${palette.overlay}`}
        />
      )}

      <aside
        ref={sidebarRef}
        onMouseLeave={() => setOpenFlyout(null)}
        onBlurCapture={(event) => {
          if (
            event.relatedTarget instanceof Node &&
            event.currentTarget.contains(event.relatedTarget)
          ) {
            return;
          }
          setOpenFlyout(null);
        }}
        className={`fixed inset-y-4 left-4 z-50 flex flex-col rounded-[28px] border backdrop-blur-2xl transition-[width,transform] duration-300 ${palette.shell}
          ${collapsed ? "lg:w-[76px]" : "lg:w-[250px]"}
          w-[min(250px,calc(100vw-2rem))]
          ${mobileOpen ? "translate-x-0" : "-translate-x-[calc(100%+1rem)]"}
          lg:translate-x-0`}
      >
        {/* BRAND */}
        <div
          className={`flex h-[76px] shrink-0 items-center border-b ${
            palette.divider
          } ${
            collapsed ? "justify-center px-3" : "justify-between px-5"
          }`}
        >
          <Link
            href="/"
            onClick={onClose}
            className="flex min-w-0 items-center gap-3"
          >
            <div
              className={`flex shrink-0 items-center justify-center rounded-xl py-1.5 ring-1 ${
                palette.brandBadge
              } ${
                collapsed ? "px-1.5" : "px-2"
              }`}
            >
              <Image
                src={nexlogo}
                alt="NEXLITE Wires & Cables"
                priority
                className={`h-auto object-contain ${
                  collapsed ? "w-9" : "w-24"
                }`}
              />
            </div>

            {!collapsed && (
              <span className={`text-[21px] font-bold tracking-tight ${palette.brand}`}>
                Nexlite
              </span>
            )}
          </Link>
        </div>

        {/* NAVIGATION */}
        <nav className="admin-sidebar-scroll flex-1 overflow-y-auto px-3 py-5">
          {!collapsed && (
            <p className={`mb-3 px-3 text-[10px] font-semibold tracking-[0.18em] ${palette.section}`}>
              WAREHOUSE MANAGEMENT
            </p>
          )}

          <div className="space-y-1.5">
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
                  <div
                    key={item.label}
                    onMouseEnter={(event) => {
                      if (collapsed) showFlyout(item.label, event.currentTarget);
                    }}
                    onFocusCapture={(event) => {
                      if (collapsed) showFlyout(item.label, event.currentTarget);
                    }}
                  >
                    <button
                      type="button"
                      onClick={(event) => {
                        if (collapsed) {
                          showFlyout(item.label, event.currentTarget);
                          return;
                        }
                        setExpandedGroups((groups) => ({
                          ...groups,
                          [item.label]: !expanded,
                        }));
                      }}
                      aria-expanded={
                        collapsed
                          ? openFlyout?.label === item.label
                          : expanded
                      }
                      aria-controls={
                        collapsed && openFlyout?.label === item.label
                          ? getFlyoutId(item.label)
                          : undefined
                      }
                      aria-label={collapsed ? item.label : undefined}
                      className={`group flex w-full items-center gap-3 rounded-2xl border ${
                        collapsed ? "px-2" : "px-3"
                      } py-2.5 text-left text-[13px] font-medium transition-all duration-200 ${focusStyles} ${
                        activeChild ? palette.activeLink : palette.link
                      }`}
                      title={collapsed ? item.label : undefined}
                    >
                      <span
                        className={`grid size-9 shrink-0 place-items-center rounded-xl border transition-colors ${
                          activeChild ? palette.activeIcon : palette.icon
                        }`}
                      >
                        <Icon size={17} />
                      </span>
                      {!collapsed && (
                        <>
                          <span className="flex-1">{item.label}</span>
                          <ChevronDown
                            size={15}
                            className={`transition-transform ${
                              activeChild ? palette.accent : palette.muted
                            } ${expanded ? "rotate-180" : ""}`}
                          />
                        </>
                      )}
                    </button>

                    {!collapsed && expanded && (
                      <div className={`ml-5 mt-2 space-y-1 border-l pl-4 ${palette.divider}`}>
                        {visibleChildren.map((child) => {
                          const active = isChildActive(child);

                          return (
                            <IntentPrefetchLink
                              key={child.label}
                              href={child.href}
                              prefetchOnIntent={
                                !child.inventorySection ||
                                pathname !== "/admin/inventory"
                              }
                              onClick={handleChildClick(child)}
                              className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs font-medium transition-colors ${focusStyles} ${
                                active ? palette.activeChild : palette.childLink
                              }`}
                            >
                              <span>{child.label}</span>
                              <NavigationPendingIndicator
                                className={palette.pending}
                              />
                            </IntentPrefetchLink>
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

              const classes = `group flex items-center gap-3 rounded-2xl border ${
                collapsed ? "px-2" : "px-3"
              } py-2.5 text-[13px] font-medium transition-all duration-200 ${focusStyles} ${
                active ? palette.activeLink : palette.link
              }`;

              const content = (
                <>
                  <span
                    className={`grid size-9 shrink-0 place-items-center rounded-xl border transition-colors ${
                      active ? palette.activeIcon : palette.icon
                    }`}
                  >
                    <Icon size={17} strokeWidth={active ? 2.2 : 1.8} />
                  </span>
                  {!collapsed && (
                    <>
                      <span className="flex-1">{item.label}</span>
                      {active && (
                        <span className={`size-1.5 rounded-full ${palette.dot}`} />
                      )}
                    </>
                  )}
                </>
              );

              return (
                <IntentPrefetchLink
                  key={item.label}
                  href={item.href}
                  onClick={() => {
                    setOpenFlyout(null);
                    onClose();
                  }}
                  title={collapsed ? item.label : undefined}
                  ariaLabel={collapsed ? item.label : undefined}
                  className={classes}
                >
                  {content}
                  <NavigationPendingIndicator className={palette.pending} />
                </IntentPrefetchLink>
              );
            })}
          </div>
        </nav>

        {collapsed && openFlyout && flyoutGroup && flyoutChildren.length > 0 && (
          <div
            className="absolute left-full z-[70] pl-2"
            style={{ top: openFlyout.top }}
          >
            <div
              id={getFlyoutId(flyoutGroup.label)}
              role="group"
              aria-label={`${flyoutGroup.label} navigation`}
              className={`admin-sidebar-scroll max-h-[calc(100dvh-2rem)] w-56 max-w-[calc(100vw-7rem)] overflow-y-auto rounded-2xl border p-2 shadow-[0_24px_70px_rgba(2,6,23,0.34)] backdrop-blur-2xl ${palette.flyout}`}
            >
              {flyoutChildren.map((child) => {
                const active = isChildActive(child);
                return (
                  <IntentPrefetchLink
                    key={child.label}
                    href={child.href}
                    prefetchOnIntent={
                      !child.inventorySection ||
                      pathname !== "/admin/inventory"
                    }
                    onClick={handleChildClick(child)}
                    className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs font-medium transition-colors ${focusStyles} ${
                      active ? palette.activeChild : palette.childLink
                    }`}
                  >
                    <span>{child.label}</span>
                    <NavigationPendingIndicator
                      className={palette.pending}
                    />
                  </IntentPrefetchLink>
                );
              })}
            </div>
          </div>
        )}

        {/* COLLAPSE */}
        <div className={`hidden shrink-0 border-t p-3 lg:block ${palette.divider}`}>
          <button
            type="button"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : undefined}
            onClick={() => {
              setOpenFlyout(null);
              onToggle();
            }}
            className={`flex w-full items-center justify-center gap-2 rounded-2xl border py-3 transition-colors ${palette.collapse} ${focusStyles}`}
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

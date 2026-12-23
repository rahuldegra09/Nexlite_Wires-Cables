
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpRight,
  Bell,
  Building2,
  ChevronDown,
  Command,
  CreditCard,
  FileText,
  LayoutDashboard,
  LoaderCircle,
  Menu,
  Moon,
  Package,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sun,
  Truck,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import LogoutButton from "@/components/admin/logout-button";
import {
  searchAdmin,
  type AdminSearchResult,
} from "./admin-search-actions";
import type { AdminNotification } from "@/lib/admin-notifications";
import { loadAdminNotifications } from "@/app/admin/(protected)/notifications/actions";
import {
  keepLowStockAlert,
  moveLowStockToScrap,
} from "@/app/admin/(protected)/inventory/actions";
import { useBusyIndicator } from "@/components/admin/busy-indicator";

type Props = {
  userName: string;
  userEmail: string;
  userRole: string;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onMenuClick: () => void;
  canAdjustInventory: boolean;
};

function AlertActionButton({
  alertId,
  decision,
  onUpdated,
}: {
  alertId: string;
  decision: "keep" | "scrap";
  onUpdated: () => Promise<void>;
}) {
  const [pending, startTransition] = useTransition();
  useBusyIndicator(pending);
  const [error, setError] = useState("");
  const router = useRouter();
  const action =
    decision === "keep" ? keepLowStockAlert : moveLowStockToScrap;

  return (
    <div className="text-right">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError("");
            try {
              await action(alertId);
              await onUpdated();
              router.refresh();
            } catch (reason) {
              setError(
                reason instanceof Error
                  ? reason.message
                  : "Could not update this low-stock alert.",
              );
            }
          })
        }
        className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition disabled:opacity-50 ${
          decision === "scrap"
            ? "bg-rose-600 text-white hover:bg-rose-700"
            : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        }`}
      >
        {pending
          ? "Saving..."
          : decision === "scrap"
            ? "Move to scrap"
            : "Keep"}
      </button>
      {error && (
        <p role="alert" className="mt-1 max-w-48 text-[10px] text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}

export default function AdminTopbar({
  userName,
  userEmail,
  userRole,
  theme,
  onToggleTheme,
  onMenuClick,
  canAdjustInventory,
}: Props) {
  const router = useRouter();
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(true);
  const [notificationsError, setNotificationsError] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<AdminSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [activeResult, setActiveResult] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const mobileSearchRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const profileContainerRef = useRef<HTMLDivElement>(null);
  const mobileSearchPanelRef = useRef<HTMLDivElement>(null);

  const refreshNotifications = useCallback(async () => {
    setNotificationsLoading(true);
    setNotificationsError(false);
    try {
      setNotifications(await loadAdminNotifications());
    } catch (error) {
      console.error("Could not load admin notifications.", error);
      setNotificationsError(true);
    } finally {
      setNotificationsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    loadAdminNotifications()
      .then((items) => {
        if (!active) return;
        setNotifications(items);
        setNotificationsError(false);
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Could not load admin notifications.", error);
        setNotificationsError(true);
      })
      .finally(() => {
        if (active) setNotificationsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const initials =
    userName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "N";
  const profilePalette =
    theme === "dark"
      ? {
          trigger:
            "border-white/10 bg-white/5 text-slate-100 hover:border-white/20 hover:bg-white/10",
          chevron: "text-slate-300",
          avatar: "ring-white/20",
          panel:
            "border-white/10 bg-slate-950/90 text-slate-100 shadow-[0_24px_70px_rgba(2,6,23,0.5)]",
          header: "border-white/10 bg-slate-900/65",
          avatarCard:
            "border-emerald-200/20 bg-emerald-300/10 text-emerald-100",
          name: "text-white",
          email: "text-slate-300",
          role: "border-emerald-200/20 bg-emerald-300/10 text-emerald-100",
          action: "text-slate-100 hover:bg-white/5",
          actionIcon: "bg-emerald-400/10 text-emerald-200",
          actionDescription: "text-slate-400",
          arrow: "text-slate-400 group-hover:text-emerald-200",
          divider: "border-white/10",
          logout:
            "text-rose-200 hover:bg-rose-400/10 focus-visible:ring-rose-300/70 focus-visible:ring-offset-slate-950",
          focus: "focus-visible:ring-emerald-300/70 focus-visible:ring-offset-slate-950",
        }
      : {
          trigger:
            "border-slate-900/10 bg-white/75 text-[#0f172a] hover:border-emerald-700/20 hover:bg-white",
          chevron: "text-[#475569]",
          avatar: "ring-white",
          panel:
            "border-slate-900/10 bg-white/95 text-[#1e293b] shadow-[0_24px_70px_rgba(15,23,42,0.18)]",
          header: "border-slate-900/10 bg-slate-50/80",
          avatarCard:
            "border-emerald-700/15 bg-emerald-600/10 text-[#047857]",
          name: "text-[#0f172a]",
          email: "text-[#475569]",
          role: "border-emerald-700/15 bg-emerald-600/10 text-[#047857]",
          action: "text-[#0f172a] hover:bg-slate-900/5",
          actionIcon: "bg-emerald-600/10 text-[#047857]",
          actionDescription: "text-[#64748b]",
          arrow: "text-[#64748b] group-hover:text-[#047857]",
          divider: "border-slate-900/10",
          logout:
            "text-rose-700 hover:bg-rose-50 focus-visible:ring-rose-600/70 focus-visible:ring-offset-white",
          focus: "focus-visible:ring-emerald-700/70 focus-visible:ring-offset-white",
        };
  const profileFocusStyles = `focus-visible:outline-none focus-visible:ring-2 ${profilePalette.focus} focus-visible:ring-offset-2`;

  useEffect(() => {
    const query = searchQuery.trim();
    if (!searchOpen || query.length < 2) return;

    let active = true;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      setSearchError("");
      try {
        const results = await searchAdmin(query);
        if (active) {
          setSearchResults(results);
          setActiveResult(0);
        }
      } catch {
        if (active) {
          setSearchResults([]);
          setSearchError("Search is temporarily unavailable. Please try again.");
        }
      } finally {
        if (active) setSearching(false);
      }
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [searchOpen, searchQuery]);

  useEffect(() => {
    const onGlobalKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
        window.setTimeout(() => {
          if (window.matchMedia("(min-width: 768px)").matches) {
            searchRef.current?.focus();
          } else {
            mobileSearchRef.current?.focus();
          }
        }, 0);
      }
      if (event.key === "Escape") {
        setSearchOpen(false);
        setProfileOpen(false);
        setNotificationOpen(false);
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !searchContainerRef.current?.contains(event.target) &&
        !mobileSearchPanelRef.current?.contains(event.target)
      ) {
        setSearchOpen(false);
      }
    };

    window.addEventListener("keydown", onGlobalKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onGlobalKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  useEffect(() => {
    if (!profileOpen) return;

    const onPointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !profileContainerRef.current?.contains(event.target)
      ) {
        setProfileOpen(false);
      }
    };

    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [profileOpen]);

  const openMobileSearch = () => {
    setSearchOpen(true);
    window.setTimeout(() => mobileSearchRef.current?.focus(), 0);
  };

  const selectSearchResult = (result: AdminSearchResult) => {
    setSearchOpen(false);
    setSearchQuery("");
    router.push(result.href);
  };

  const handleSearchKeyDown = (
    event: ReactKeyboardEvent<HTMLInputElement>,
  ) => {
    if (event.key === "ArrowDown" && searchResults.length > 0) {
      event.preventDefault();
      setActiveResult((index) => (index + 1) % searchResults.length);
    } else if (event.key === "ArrowUp" && searchResults.length > 0) {
      event.preventDefault();
      setActiveResult(
        (index) => (index - 1 + searchResults.length) % searchResults.length,
      );
    } else if (event.key === "Enter" && searchResults[activeResult]) {
      event.preventDefault();
      selectSearchResult(searchResults[activeResult]);
    }
  };

  const resultIcon = (result: AdminSearchResult) => {
    const iconClass = "size-4";
    switch (result.kind) {
      case "sale":
      case "quotation":
        return <FileText className={iconClass} />;
      case "customer":
        return <UserRound className={iconClass} />;
      case "supplier":
        return <Truck className={iconClass} />;
      case "inventory":
        return <Package className={iconClass} />;
      case "movement":
        return <ArrowLeftRight className={iconClass} />;
      case "purchase":
      case "catalogue":
        return <ShoppingCart className={iconClass} />;
      case "employee":
      case "salary":
        return <Wallet className={iconClass} />;
      case "user":
        return <ShieldCheck className={iconClass} />;
      case "company":
        return <Building2 className={iconClass} />;
      case "page":
        if (result.href.includes("/profile")) return <Building2 className={iconClass} />;
        if (result.href.includes("/users")) return <ShieldCheck className={iconClass} />;
        if (result.href.includes("/sales")) return <CreditCard className={iconClass} />;
        if (result.href.includes("/inventory")) return <Package className={iconClass} />;
        if (result.href.includes("/purchases")) return <ShoppingCart className={iconClass} />;
        if (result.href.includes("/salary")) return <Wallet className={iconClass} />;
        return <LayoutDashboard className={iconClass} />;
    }
  };

  const notificationIcon = (category: AdminNotification["category"]) => {
    switch (category) {
      case "Inventory":
        return <Package className="size-4" />;
      case "Sales":
        return <CreditCard className="size-4" />;
      case "Quotations":
        return <FileText className="size-4" />;
      case "Purchases":
        return <ShoppingCart className="size-4" />;
      case "Payroll":
        return <Wallet className="size-4" />;
    }
  };

  const severityClass = (severity: AdminNotification["severity"]) => {
    if (severity === "urgent") {
      return "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-200";
    }
    if (severity === "attention") {
      return "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-200";
    }
    return "border-slate-200 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-slate-800 dark:text-slate-300";
  };

  const severityLabel = (severity: AdminNotification["severity"]) =>
    severity === "urgent"
      ? "Urgent"
      : severity === "attention"
        ? "Review"
        : "Due";

  const searchPanel = (mobile = false) => (
    <div
      className={`overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_24px_70px_-24px_rgba(15,23,42,0.42)] dark:border-white/10 dark:bg-slate-900 ${
        mobile ? "w-full" : "absolute right-0 top-full z-[60] mt-3 w-[min(34rem,calc(100vw-2rem))]"
      }`}
    >
      {mobile && (
        <div className="flex items-center gap-3 border-b border-slate-100 p-3 dark:border-white/10">
          <Search className="size-4 shrink-0 text-indigo-500" />
          <input
            ref={mobileSearchRef}
            autoFocus
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Search pages, invoices, suppliers..."
            aria-label="Search all admin records"
            role="combobox"
            aria-expanded={searchOpen}
            aria-controls="admin-search-results-mobile"
            aria-activedescendant={
              searchResults.length > 0
                ? `admin-search-result-mobile-${activeResult}`
                : undefined
            }
            className="min-w-0 flex-1 bg-transparent py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
          />
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            aria-label="Close search"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      <div className="max-h-[min(65vh,30rem)] overflow-y-auto p-2">
        {searchQuery.trim().length < 2 ? (
          <div className="px-3 py-5 text-center">
            <Search className="mx-auto size-5 text-indigo-500" />
            <p className="mt-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
              Search across your workspace
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Find pages, invoices, quotations, suppliers, purchases, and more.
            </p>
          </div>
        ) : searching ? (
          <div className="flex items-center justify-center gap-2 px-4 py-8 text-sm text-slate-500 dark:text-slate-400">
            <LoaderCircle className="size-4 animate-spin text-indigo-500" />
            Searching your workspace…
          </div>
        ) : searchError ? (
          <p role="alert" className="px-4 py-7 text-center text-sm text-rose-600 dark:text-rose-300">
            {searchError}
          </p>
        ) : searchResults.length === 0 ? (
          <p className="px-4 py-7 text-center text-sm text-slate-500 dark:text-slate-400">
            No results found for <span className="font-semibold text-slate-700 dark:text-slate-200">&quot;{searchQuery.trim()}&quot;</span>
          </p>
        ) : (
          <ul
            id={mobile ? "admin-search-results-mobile" : "admin-search-results"}
            role="listbox"
            aria-label="Search results"
          >
            {searchResults.map((result, index) => (
              <li key={result.id}>
                <button
                  type="button"
                  id={`admin-search-result-${mobile ? "mobile-" : ""}${index}`}
                  role="option"
                  aria-selected={activeResult === index}
                  onMouseEnter={() => setActiveResult(index)}
                  onClick={() => selectSearchResult(result)}
                  className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition duration-150 ${
                    activeResult === index
                      ? "bg-indigo-50 text-indigo-800 dark:bg-indigo-400/10 dark:text-indigo-100"
                      : "text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-white/5"
                  }`}
                >
                  <span className={`grid size-9 shrink-0 place-items-center rounded-xl transition ${
                    activeResult === index
                      ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-200"
                      : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300"
                  }`}>
                    {resultIcon(result)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{result.title}</span>
                    <span className="mt-0.5 block truncate text-xs text-slate-500 dark:text-slate-400">
                      {result.description}
                    </span>
                  </span>
                  <span className="hidden shrink-0 items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400 sm:flex">
                    {result.group}
                    <ArrowUpRight className="size-3" />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/80 px-3 py-2 text-[10px] text-slate-500 dark:border-white/10 dark:bg-slate-950/50 dark:text-slate-400">
        <span>Use ↑ ↓ to navigate · Enter to open</span>
        <span className="hidden items-center gap-1 sm:flex">
          <Command className="size-3" /> K
        </span>
      </div>
    </div>
  );

  return (
    <header className="sticky top-0 z-30 h-[76px] border-b border-slate-200/70 bg-white/75 shadow-[0_8px_24px_-22px_rgba(15,23,42,0.5)] backdrop-blur-2xl transition-colors dark:border-white/10 dark:bg-slate-950/65">
      <div className="flex h-full items-center justify-between gap-3 px-3 sm:gap-4 sm:px-6 xl:px-7">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onMenuClick}
            className="rounded-xl border border-slate-200/80 bg-white/80 p-2 text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:bg-indigo-50 hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white lg:hidden"
            aria-label="Open navigation"
          >
            <Menu size={20} />
          </button>

          <div className="min-w-0">
            <p className="hidden text-[9px] font-bold uppercase tracking-[0.2em] text-indigo-600 dark:text-indigo-300 sm:block">
              Nexlite · Workspace
            </p>
            <h1 className="truncate text-sm font-bold tracking-tight text-slate-950 dark:text-white sm:mt-0.5 sm:text-base">
              <span className="sm:hidden">{userName.split(" ")[0]}</span>
              <span className="hidden sm:inline">
                Welcome back, {userName.split(" ")[0]}
              </span>
              <span aria-hidden="true" className="ml-1.5 hidden origin-bottom animate-pulse text-amber-500 sm:inline-block">✦</span>
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3">
          <div ref={searchContainerRef} className="relative">
            <div className="hidden h-10 w-52 items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/80 px-3 shadow-sm transition duration-200 focus-within:border-indigo-300 focus-within:shadow-[0_0_0_4px_rgba(99,102,241,0.1)] dark:border-white/10 dark:bg-white/5 md:flex lg:w-[21rem]">
              <Search size={16} className="shrink-0 text-slate-400" />
              <input
                ref={searchRef}
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(event) => setSearchQuery(event.target.value)}
                onKeyDown={handleSearchKeyDown}
                type="search"
                placeholder="Search anything..."
                aria-label="Search all admin records"
                role="combobox"
                aria-expanded={searchOpen}
                aria-controls="admin-search-results"
                aria-activedescendant={
                  searchResults.length > 0
                    ? `admin-search-result-${activeResult}`
                    : undefined
                }
                className="w-full min-w-0 bg-transparent text-xs text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100"
              />
              <kbd className="flex shrink-0 items-center gap-0.5 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-1 text-[9px] font-semibold text-slate-400 dark:border-white/10 dark:bg-slate-900 dark:text-slate-500">
                <Command size={10} />K
              </kbd>
            </div>
            <button
              type="button"
              onClick={openMobileSearch}
              aria-label="Search all admin records"
              className="grid size-10 place-items-center rounded-xl border border-slate-200/80 bg-white/80 text-slate-600 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:text-indigo-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:border-indigo-300/30 md:hidden"
            >
              <Search size={18} />
            </button>
            {searchOpen && <div className="hidden md:block">{searchPanel()}</div>}
          </div>

          {searchOpen && (
            <div
              className="fixed inset-0 z-[70] bg-slate-950/45 p-3 pt-20 backdrop-blur-sm md:hidden"
              onClick={() => setSearchOpen(false)}
            >
              <div
                ref={mobileSearchPanelRef}
                onClick={(event) => event.stopPropagation()}
              >
                {searchPanel(true)}
              </div>
            </div>
          )}

          {/* NOTIFICATIONS */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setNotificationOpen((value) => !value);
                setProfileOpen(false);
              }}
              aria-label={
                notificationsLoading
                  ? "Loading important notifications"
                  : `${notifications.length} important notifications`
              }
              title="Important notifications"
              aria-expanded={notificationOpen}
              className="relative flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-700 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Bell size={18} />
              {notifications.length > 0 && (
                <span className="absolute -right-1 -top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-rose-600 px-1 text-[9px] font-bold leading-none text-white ring-2 ring-white dark:ring-slate-950">
                  {notifications.length > 99 ? "99+" : notifications.length}
                </span>
              )}
            </button>

            {notificationOpen && (
              <div className="fixed left-3 right-3 top-[88px] z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_24px_70px_-24px_rgba(15,23,42,0.42)] dark:border-white/10 dark:bg-slate-900 sm:absolute sm:left-auto sm:right-0 sm:top-12 sm:w-[min(27rem,calc(100vw-1.5rem))]">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 dark:border-white/10">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-400/10 dark:text-indigo-300">
                      <Bell className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        Important notifications
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                        {notificationsLoading
                          ? "Checking your workspace"
                          : notificationsError
                            ? "Notifications could not be loaded"
                            : notifications.length
                          ? `${notifications.length} live items across your workspace`
                          : "Everything is up to date"}
                      </p>
                    </div>
                  </div>
                  {notifications.length > 0 && (
                    <span className="shrink-0 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-bold tabular-nums text-rose-700 dark:bg-rose-400/10 dark:text-rose-200">
                    {notifications.length} pending
                    </span>
                  )}
                </div>
                {notificationsLoading ? (
                  <div className="flex items-center justify-center gap-3 px-5 py-9 text-sm text-slate-500 dark:text-slate-400">
                    <span className="size-4 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
                    Loading important notifications…
                  </div>
                ) : notificationsError ? (
                  <div className="px-5 py-9 text-center">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                      Notifications are temporarily unavailable
                    </p>
                    <button
                      type="button"
                      onClick={() => void refreshNotifications()}
                      className="mt-3 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      Try again
                    </button>
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="px-5 py-9 text-center">
                    <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300">
                      <Bell className="size-5" />
                    </span>
                    <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-100">
                      You&apos;re all caught up
                    </p>
                    <p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-slate-500 dark:text-slate-400">
                      Important stock, payment, quotation, and payroll items will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="max-h-[min(70vh,34rem)] space-y-2 overflow-y-auto p-2.5">
                    {notifications.map((notification) => (
                      <article
                        key={notification.id}
                        className="group rounded-xl border border-slate-200/80 bg-white transition hover:border-indigo-200 hover:shadow-sm dark:border-white/10 dark:bg-slate-900 dark:hover:border-indigo-300/25"
                      >
                        <div className="flex items-start gap-3 p-3">
                          <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${
                            notification.severity === "urgent"
                              ? "bg-rose-50 text-rose-600 dark:bg-rose-400/10 dark:text-rose-300"
                              : notification.severity === "attention"
                                ? "bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300"
                                : "bg-indigo-50 text-indigo-600 dark:bg-indigo-400/10 dark:text-indigo-300"
                          }`}>
                            {notification.severity === "urgent" ? (
                              <AlertTriangle className="size-4" />
                            ) : (
                              notificationIcon(notification.category)
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <Link
                              href={notification.href}
                              onClick={() => setNotificationOpen(false)}
                              className="block rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900 group-hover:text-indigo-700 dark:text-slate-100 dark:group-hover:text-indigo-200">
                                  {notification.title}
                                </span>
                                <span className={`rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide ${severityClass(notification.severity)}`}>
                                  {severityLabel(notification.severity)}
                                </span>
                              </div>
                              <span className="mt-1 block text-xs leading-5 text-slate-500 dark:text-slate-400">
                                {notification.detail}
                              </span>
                              <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
                                {notification.category}
                                <ArrowUpRight className="size-3 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                              </span>
                            </Link>
                          </div>
                        </div>
                        {notification.lowStockAlertId && canAdjustInventory && (
                          <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-3 py-2 dark:border-white/10">
                            <AlertActionButton
                              alertId={notification.lowStockAlertId}
                              decision="keep"
                              onUpdated={refreshNotifications}
                            />
                            <AlertActionButton
                              alertId={notification.lowStockAlertId}
                              decision="scrap"
                              onUpdated={refreshNotifications}
                            />
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )}
                <div className="border-t border-slate-100 bg-slate-50/80 px-4 py-2 text-[10px] text-slate-500 dark:border-white/10 dark:bg-slate-950/50 dark:text-slate-400">
                  Live items update when you resolve them or refresh the workspace.
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-pressed={theme === "dark"}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 dark:border-white/20 dark:bg-white/10 dark:text-slate-100 dark:hover:bg-white/20"
          >
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {/* PROFILE */}
          <div ref={profileContainerRef} className="relative">
            <button
              id="admin-account-trigger"
              type="button"
              onClick={() => {
                setProfileOpen((value) => !value);
                setNotificationOpen(false);
              }}
              aria-label={
                profileOpen
                  ? "Close account menu"
                  : `Open account menu for ${userName}`
              }
              aria-haspopup="true"
              aria-controls={profileOpen ? "admin-account-menu" : undefined}
              aria-expanded={profileOpen}
              className={`group flex h-10 items-center gap-2 rounded-full border px-1.5 pr-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 ${profilePalette.focus} focus-visible:ring-offset-2 ${
                profilePalette.trigger
              }`}
            >
              <span
                className={`grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-emerald-700 to-teal-900 text-[11px] font-bold text-white shadow-sm ring-2 transition duration-200 group-hover:scale-105 ${
                  profilePalette.avatar
                }`}
              >
                {initials}
              </span>
              <span className="hidden max-w-24 truncate sm:inline">
                {userName.split(" ")[0]}
              </span>
              <ChevronDown
                size={15}
                className={`hidden transition-transform sm:block ${profilePalette.chevron} ${
                  profileOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {profileOpen && (
              <div
                id="admin-account-menu"
                aria-labelledby="admin-account-trigger"
                className={`absolute right-0 top-[calc(100%+0.75rem)] z-[80] w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-[24px] border backdrop-blur-2xl ${profilePalette.panel}`}
              >
                <div
                  className={`relative overflow-hidden border-b p-5 ${profilePalette.header}`}
                >
                  <div
                    aria-hidden="true"
                    className={`absolute -right-7 -top-8 size-32 rounded-full blur-3xl ${
                      theme === "dark" ? "bg-emerald-400/10" : "bg-emerald-500/10"
                    }`}
                  />
                  <div className="relative flex items-center gap-3">
                    <div
                      className={`grid size-14 shrink-0 place-items-center rounded-2xl border text-sm font-bold shadow-inner ${profilePalette.avatarCard}`}
                    >
                      {initials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-sm font-semibold ${profilePalette.name}`}
                      >
                        {userName}
                      </p>
                      <p
                        title={userEmail}
                        className={`mt-0.5 truncate text-xs ${profilePalette.email}`}
                      >
                        {userEmail}
                      </p>
                      <span
                        className={`mt-2 inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[10px] font-bold uppercase tracking-[0.12em] ${profilePalette.role}`}
                      >
                        <ShieldCheck className="size-3" />
                        {userRole}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="p-2.5">
                  <Link
                    href="/admin/profile"
                    onClick={() => setProfileOpen(false)}
                    className={`group flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-semibold transition-colors ${profilePalette.action} ${profileFocusStyles}`}
                  >
                    <span
                      className={`grid size-10 shrink-0 place-items-center rounded-xl ${profilePalette.actionIcon}`}
                    >
                      <Building2 className="size-[18px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block">Company profile</span>
                      <span
                        className={`mt-0.5 block truncate text-xs font-normal ${profilePalette.actionDescription}`}
                      >
                        Business details and tax settings
                      </span>
                    </span>
                    <ArrowUpRight
                      className={`size-4 shrink-0 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 ${profilePalette.arrow}`}
                    />
                  </Link>
                  <div className={`mt-2 border-t pt-2 ${profilePalette.divider}`}>
                    <LogoutButton
                      className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${profilePalette.logout} ${profileFocusStyles}`}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

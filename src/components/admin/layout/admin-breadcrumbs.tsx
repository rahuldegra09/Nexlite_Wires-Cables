"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const routeLabels: Record<string, string> = {
  inventory: "Inventory",
  "add-stock": "Add Stock",
  sales: "Sales",
  payments: "Payments",
  "add-sale": "Add Sale",
  quotations: "Quotations",
  purchases: "Purchases",
  "add-purchase": "Add Purchase",
};

export default function AdminBreadcrumbs() {
  const pathname = usePathname();
  const segments = pathname
    .split("/")
    .filter(Boolean)
    .slice(1)
    .filter((segment, index) => index !== 0 || segment !== "dashboard");
  const crumbs = [{ label: "Dashboard", href: "/admin/dashboard" }];
  let href = "/admin";

  for (const segment of segments) {
    href += `/${segment}`;
    crumbs.push({
      label: routeLabels[segment] ?? segment.replaceAll("-", " "),
      href,
    });
  }

  return (
    <nav aria-label="Breadcrumb" className="mb-3 text-xs sm:text-sm">
      {crumbs.map((crumb, index) => {
        const current = index === crumbs.length - 1;
        return (
          <span key={crumb.href}>
            {index > 0 && <span className="mx-2">/</span>}
            {current ? (
              <span aria-current="page" className="font-medium capitalize text-slate-800 dark:text-slate-100">
                {crumb.label}
              </span>
            ) : (
              <Link href={crumb.href} className="capitalize text-slate-500 transition-colors hover:text-indigo-700 dark:text-slate-400 dark:hover:text-indigo-300">
                {crumb.label}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}

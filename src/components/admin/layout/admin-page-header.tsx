import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";
import AdminBreadcrumbs from "./admin-breadcrumbs";

type Props = {
  title: string;
  description?: string;
  addHref?: string;
  addLabel?: string;
  addDisabled?: boolean;
  backHref?: string;
  statusLabel?: string;
  tone?: "indigo" | "teal";
  className?: string;
};

export default function AdminPageHeader({
  title,
  description,
  addHref,
  addLabel,
  addDisabled = false,
  backHref,
  statusLabel,
  tone = "indigo",
  className = "",
}: Props) {
  const addClasses = tone === "teal"
    ? "bg-[#119b99] hover:bg-[#087f7e]"
    : "bg-indigo-600 hover:bg-indigo-700";

  return (
    <header className={`flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/80 sm:flex-row sm:items-center sm:justify-between ${className}`}>
      <div className="min-w-0">
        {backHref && <AdminBreadcrumbs />}
        <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
        {statusLabel && (
          <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
            {statusLabel}
          </span>
        )}
        {backHref ? (
          <Link
            href={backHref}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <ArrowLeft size={16} />
            Back
          </Link>
        ) : addHref && addLabel ? (
          <Link
            href={addHref}
            aria-disabled={addDisabled}
            onClick={(event) => {
              if (addDisabled) event.preventDefault();
            }}
            className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 ${addClasses} ${addDisabled ? "cursor-not-allowed opacity-40" : ""}`}
          >
            <Plus size={16} />
            {addLabel}
          </Link>
        ) : null}
      </div>
    </header>
  );
}

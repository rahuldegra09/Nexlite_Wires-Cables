export default function Loading() {
  return (
    <section
      className="admin-page-content min-h-[60vh] space-y-5 p-2"
      aria-busy="true"
      aria-label="Loading workspace data"
    >
      <span className="sr-only" role="status">
        Loading workspace data…
      </span>
      <div className="animate-pulse space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="h-9 w-56 rounded-lg bg-slate-200 dark:bg-slate-700" />
          <div className="h-10 w-36 rounded-xl bg-slate-200 dark:bg-slate-700" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="h-28 rounded-2xl border border-slate-200 bg-white/90 dark:border-white/10 dark:bg-slate-900/80"
            />
          ))}
        </div>
        <div className="h-72 rounded-2xl border border-slate-200 bg-white/90 dark:border-white/10 dark:bg-slate-900/80" />
        <div className="h-64 rounded-2xl border border-slate-200 bg-white/90 dark:border-white/10 dark:bg-slate-900/80" />
      </div>
    </section>
  );
}

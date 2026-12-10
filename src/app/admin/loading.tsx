export default function Loading() {
  return (
    <main
      className="admin-auth flex min-h-screen items-center justify-center p-5"
      aria-busy="true"
      aria-label="Loading admin page"
    >
      <span className="sr-only" role="status">
        Loading admin page…
      </span>
      <div className="w-full max-w-5xl animate-pulse overflow-hidden rounded-[2rem] border border-white/70 bg-white/55 shadow-2xl backdrop-blur-2xl">
        <div className="grid min-h-[34rem] lg:grid-cols-2">
          <div className="flex flex-col justify-center p-8 sm:p-12">
            <div className="h-12 w-48 rounded-xl bg-slate-200" />
            <div className="mt-12 h-4 w-44 rounded bg-slate-200" />
            <div className="mt-5 h-10 w-64 rounded-lg bg-slate-200" />
            <div className="mt-3 h-4 w-full max-w-sm rounded bg-slate-200" />
            <div className="mt-9 h-12 rounded-xl bg-slate-200" />
            <div className="mt-4 h-12 rounded-xl bg-slate-200" />
            <div className="mt-6 h-12 rounded-xl bg-indigo-200" />
          </div>
          <div className="hidden bg-indigo-100/70 lg:block" />
        </div>
      </div>
    </main>
  );
}

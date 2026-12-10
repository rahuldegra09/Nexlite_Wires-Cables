export default function Loading() {
  return (
    <div
      className="public-site min-h-screen animate-pulse bg-paper"
      aria-busy="true"
      aria-label="Loading page content"
    >
      <span className="sr-only" role="status">
        Loading page content…
      </span>
      <header className="flex h-[70px] items-center justify-between border-b border-warm-border bg-white px-5 sm:px-8">
        <div className="h-8 w-36 rounded-lg bg-slate-200" />
        <div className="hidden items-center gap-5 md:flex">
          <div className="h-3 w-14 rounded bg-slate-200" />
          <div className="h-3 w-14 rounded bg-slate-200" />
          <div className="h-3 w-14 rounded bg-slate-200" />
          <div className="h-9 w-28 rounded-xl bg-slate-200" />
        </div>
      </header>
      <main>
        <section className="min-h-[min(70vh,620px)] bg-deep-teal px-5 py-16 sm:px-8">
          <div className="mx-auto flex min-h-[min(60vh,520px)] max-w-7xl flex-col justify-center gap-5">
            <div className="h-5 w-44 rounded-full bg-white/15" />
            <div className="h-14 max-w-2xl rounded-xl bg-white/15 sm:h-20" />
            <div className="h-5 max-w-xl rounded-lg bg-white/10" />
            <div className="h-5 max-w-lg rounded-lg bg-white/10" />
            <div className="mt-3 h-12 w-44 rounded-xl bg-white/15" />
          </div>
        </section>
        <section className="mx-auto grid max-w-7xl gap-5 px-5 py-12 sm:grid-cols-2 sm:px-8 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <div
              key={index}
              className="h-64 rounded-2xl border border-warm-border bg-white"
            />
          ))}
        </section>
      </main>
      <footer className="h-24 bg-deep-teal" />
    </div>
  );
}

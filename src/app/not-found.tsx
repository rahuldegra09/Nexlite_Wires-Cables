import Link from "next/link";
import { ArrowRight, Cable } from "lucide-react";
import Header from "@/components/header";
import Footer from "@/components/footer";

export default function NotFound() {
  return (
    <div className="public-site min-h-screen bg-paper">
      <Header />
      <main className="grid min-h-[65svh] place-items-center bg-paper px-5 py-16">
        <div className="mx-auto max-w-xl text-center">
          <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-seafoam text-copper shadow-[inset_4px_4px_9px_#e5d9d0,inset_-4px_-4px_9px_#fffaf6]">
            <Cable size={30} strokeWidth={1.6} />
          </span>
          <p className="mt-6 text-xs font-bold uppercase tracking-[0.2em] text-copper">
            Page not found
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-deep-teal sm:text-4xl">
            This connection goes nowhere.
          </h1>
          <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-stone">
            The page may have moved or the address may be incorrect. Browse our
            cable range or return to the homepage.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              href="/products"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-copper px-5 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-copper focus-visible:ring-offset-2"
            >
              Browse products <ArrowRight size={17} />
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-warm-border bg-white px-5 text-sm font-semibold text-deep-teal transition hover:border-copper/40 hover:text-copper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-copper focus-visible:ring-offset-2"
            >
              Go to homepage
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

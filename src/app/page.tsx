import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  ArrowUpRight,
  Cable,
  Factory,
  Headphones,
  ShieldCheck,
} from "lucide-react";
import Header from "@/components/header";
import ProductCard from "@/components/product-card";
import Footer from "@/components/footer";
import HeroCableVideo from "@/components/hero-cable-video";
import HeroWireLogo from "@/components/hero-wire-logo";
import ScrollExperience, {
  ScrollReveal,
} from "@/components/scroll-experience";
import { getPublicCatalogue } from "@/lib/public-catalogue";

const benefits = [
  {
    icon: ShieldCheck,
    title: "Quality focused",
    text: "Product solutions selected for dependable everyday connections.",
  },
  {
    icon: Factory,
    title: "Built for varied applications",
    text: "Cable options for residential, commercial, and industrial needs.",
  },
  {
    icon: Headphones,
    title: "Helpful product guidance",
    text: "Talk with our team about the right cable for your requirement.",
  },
];

async function HomeContent() {
  const { categories, products } = await getPublicCatalogue();
  const catalogueHighlights = products.slice(0, 3);
  const sizeOptionCount = products.reduce(
    (total, product) => total + product.sizeOptions.length,
    0,
  );

  return (
      <main className="bg-paper">
        <section className="relative isolate overflow-hidden bg-deep-teal text-white">
          <HeroCableVideo />
          <div className="relative mx-auto grid min-h-[calc(100svh-70px)] w-full max-w-7xl items-center gap-8 px-5 py-16 min-[821px]:min-h-[calc(100svh-82px)] sm:px-7 lg:grid-cols-[1.05fr_0.95fr] lg:gap-4 lg:px-8 lg:py-20">
            <div className="relative z-10 max-w-2xl">
              <p className="inline-flex items-center gap-2.5 rounded-full border border-copper-light/25 bg-copper-light/10 px-3.5 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-copper-light">
                <span className="size-2 rounded-full bg-copper-light shadow-[0_0_16px_4px_rgba(227,72,50,0.45)]" />
                Nexlite wires &amp; cables
              </p>

              <h1 className="mt-7 max-w-[760px] text-[clamp(2.8rem,6.2vw,5.5rem)] font-bold leading-[0.98] tracking-[-0.055em]">
                Reliable connections.
                <span className="mt-2 block bg-gradient-to-r from-indigo-300 via-indigo-500 to-sky-300 bg-clip-text text-transparent">
                  Stronger futures.
                </span>
              </h1>

              <p className="mt-6 max-w-xl text-base leading-7 text-slate-300 sm:text-lg sm:leading-8">
                Explore electrical wire and cable solutions for residential,
                commercial, and industrial applications.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/products"
                  className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-copper px-5 text-sm font-bold text-white shadow-lg shadow-copper/20 transition duration-200 hover:-translate-y-0.5 hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-copper-light focus-visible:ring-offset-2 focus-visible:ring-offset-deep-teal"
                >
                  Explore the catalogue
                  <ArrowRight
                    size={17}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/[0.04] px-5 text-sm font-semibold text-white transition hover:border-copper-light/50 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                >
                  Talk to our team
                  <ArrowUpRight size={16} />
                </Link>
              </div>

              <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-white/10 pt-5 text-xs text-slate-400">
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck size={15} className="text-copper-light" />
                  Product specifications at a glance
                </span>
                <span className="inline-flex items-center gap-2">
                  <Cable size={15} className="text-copper-light" />
                  {categories.length} cable families to explore
                </span>
              </div>
            </div>

            <HeroWireLogo />
          </div>
        </section>

        <ScrollReveal className="border-b border-warm-border bg-paper">
          <div className="mx-auto grid w-full max-w-7xl grid-cols-2 px-5 py-5 sm:px-7 md:grid-cols-4 lg:px-8">
            {[
              { value: categories.length, label: "Product families" },
              { value: products.length, label: "Catalogue products" },
              { value: sizeOptionCount, label: "Available size options" },
              { value: "Direct", label: "Product guidance" },
            ].map((item, index) => (
              <div
                className={`px-3 py-4 text-center sm:px-5 ${
                  index < 3 ? "md:border-r md:border-warm-border" : ""
                } ${index < 2 ? "border-b border-warm-border md:border-b-0" : ""}`}
                key={item.label}
              >
                <strong className="block text-xl font-bold tracking-tight text-deep-teal sm:text-2xl">
                  {item.value}
                </strong>
                <span className="mt-1 block text-[11px] text-stone sm:text-xs">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </ScrollReveal>

        <ScrollReveal className="bg-seafoam py-16 sm:py-20 lg:py-24">
          <div className="mx-auto w-full max-w-7xl px-5 sm:px-7 lg:px-8">
            <div className="mb-9 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-copper">
                  Explore our range
                </p>
                <h2 className="mt-2 text-3xl font-bold tracking-tight text-deep-teal sm:text-4xl">
                  The right family for every connection
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-stone">
                  Browse by cable type, then compare product details and
                  specifications.
                </p>
              </div>
              <Link
                href="/products"
                className="inline-flex w-fit items-center gap-2 text-sm font-bold text-deep-teal transition hover:text-copper"
              >
                View all products <ArrowUpRight size={17} />
              </Link>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((category, index) => (
                <Link
                  key={category.id}
                  href={`/products?category=${category.id}`}
                  className="group relative flex min-h-36 items-center gap-4 overflow-hidden rounded-3xl border border-white/80 bg-seafoam p-5 shadow-[8px_8px_18px_#e5d9d0,-8px_-8px_18px_#fffaf6] transition duration-300 hover:-translate-y-1 hover:shadow-[12px_12px_24px_#ead3c2,-12px_-12px_24px_#fffaf6]"
                >
                  <div className="relative grid size-[72px] shrink-0 place-items-center overflow-hidden rounded-2xl bg-seafoam text-copper shadow-[inset_4px_4px_9px_#e5d9d0,inset_-4px_-4px_9px_#fffaf6] transition duration-300 group-hover:scale-[1.03]">
                    {category.imageUrl ? (
                      <Image
                        src={category.imageUrl}
                        alt={`${category.displayName} cable`}
                        fill
                        unoptimized
                        sizes="72px"
                        className="object-contain p-1"
                      />
                    ) : (
                      <Cable size={25} strokeWidth={1.7} />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-[9px] font-bold tracking-[0.17em] text-copper">
                      FAMILY 0{index + 1}
                    </span>
                    <h3 className="mt-1 text-base font-bold text-deep-teal">
                      {category.displayName}
                    </h3>
                    <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-stone transition group-hover:text-deep-teal">
                      Browse range
                      <ArrowRight
                        size={13}
                        className="transition-transform group-hover:translate-x-1"
                      />
                    </span>
                  </div>
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-9 -right-7 size-24 rounded-full border-[10px] border-copper/[0.06] transition duration-500 group-hover:scale-125 group-hover:border-copper/10"
                  />
                </Link>
              ))}
            </div>
          </div>
        </ScrollReveal>

        <ScrollReveal className="bg-paper py-16 sm:py-20 lg:py-24">
          <div className="mx-auto w-full max-w-7xl px-5 sm:px-7 lg:px-8">
            <div className="mb-9 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-copper">
                  Selected configurations
                </p>
                <h2 className="mt-2 text-3xl font-bold tracking-tight text-deep-teal sm:text-4xl">
                  Explore cable configurations
                </h2>
                <p className="mt-3 text-sm leading-6 text-stone">
                  Explore product configurations and available size options.
                </p>
              </div>
              <Link
                href="/products"
                className="inline-flex w-fit items-center gap-2 text-sm font-bold text-deep-teal transition hover:text-copper"
              >
                Browse full catalogue <ArrowUpRight size={17} />
              </Link>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {catalogueHighlights.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
              {catalogueHighlights.length === 0 && (
                <p className="rounded-2xl border border-dashed border-warm-border bg-white p-8 text-sm text-stone sm:col-span-2 xl:col-span-3">
                  No cable configurations have been added to the catalogue yet.
                </p>
              )}
            </div>
          </div>
        </ScrollReveal>

        <ScrollReveal className="bg-seafoam py-16 sm:py-20 lg:py-24">
          <div className="mx-auto w-full max-w-7xl px-5 sm:px-7 lg:px-8">
            <div className="mx-auto mb-10 max-w-2xl text-center">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-copper">
                Why Nexlite
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-deep-teal sm:text-4xl">
                Made to help you choose with confidence
              </h2>
              <p className="mt-3 text-sm leading-6 text-stone">
                Explore the range, compare technical details, and get in touch
                when you need guidance.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {benefits.map((benefit, index) => {
                const Icon = benefit.icon;

                return (
                  <article
                    className="group rounded-2xl border border-warm-border bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-deep-teal/5"
                    key={benefit.title}
                  >
                    <div className="flex items-center justify-between">
                      <span className="grid size-12 place-items-center rounded-xl bg-copper/10 text-copper transition group-hover:bg-copper group-hover:text-white">
                        <Icon size={22} />
                      </span>
                      <span className="text-[10px] font-bold tracking-[0.16em] text-slate-300">
                        0{index + 1}
                      </span>
                    </div>
                    <h3 className="mt-5 text-base font-bold text-deep-teal">
                      {benefit.title}
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-stone">
                      {benefit.text}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </ScrollReveal>

      </main>
  );
}

function HomeLoading() {
  return (
    <main className="bg-paper">
      <section className="h-[650px] animate-pulse bg-deep-teal" />
      <section className="mx-auto grid max-w-7xl gap-5 px-5 py-16 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div
            className="h-80 animate-pulse rounded-2xl bg-slate-100"
            key={index}
          />
        ))}
      </section>
    </main>
  );
}

export default function Home() {
  return (
    <div className="public-site min-h-screen bg-paper">
      <Header />
      <ScrollExperience />
      <Suspense fallback={<HomeLoading />}>
        <HomeContent />
      </Suspense>
      <Footer />
    </div>
  );
}

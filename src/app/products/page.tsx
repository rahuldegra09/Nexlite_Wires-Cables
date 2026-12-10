
import type { Metadata } from "next";
import { Suspense } from "react";
import Header from "@/components/header";
import Footer from "@/components/footer";
import CatalogueClient from "@/components/catalogue-client";
import WireCoil from "@/components/wire-coil";
import { getPublicCatalogue } from "@/lib/public-catalogue";

export const metadata: Metadata = {
  title: "Our Products",
  description:
    "Explore our range of electrical wires and cables, including power, control, flexible and industrial cables.",
};

export const instant = false;

type Props = {
  searchParams: Promise<{ category?: string | string[] }>;
};

async function ProductsPageContent({ searchParams }: Props) {
  const { categories, products } = await getPublicCatalogue();
  const { category } = await searchParams;
  const requestedCategory = Array.isArray(category) ? category[0] : category;
  const initialCategory = categories.find(
    (item) => item.id === requestedCategory,
  )?.id ?? "all";

  return (
      <main>
        <section className="relative isolate overflow-hidden bg-deep-teal py-14 text-white sm:py-16">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_80%_50%,rgba(227,72,50,0.18),transparent_35%)]"
          />
          <div className="relative mx-auto grid w-full max-w-7xl items-center gap-4 px-5 sm:px-7 md:grid-cols-[1fr_260px] lg:px-8">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-copper-light/25 bg-copper-light/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-copper-light">
                <span className="size-1.5 rounded-full bg-copper-light" />
                {categories.length} product families
              </span>
              <h1 className="mt-5 max-w-3xl text-[clamp(2.4rem,5vw,4rem)] font-bold leading-[1.02] tracking-[-0.045em]">
                Explore the Nexlite{" "}
                <span className="text-copper-light">cable range.</span>
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base">
                Find wire and cable solutions by application, then review the
                product details and technical specifications.
              </p>
            </div>
            <div className="hidden justify-self-end md:block">
              <WireCoil className="w-56 opacity-90" />
            </div>
          </div>
        </section>

        <section className="bg-seafoam py-12 sm:py-16 lg:py-20">
          <div className="mx-auto w-full max-w-7xl px-5 sm:px-7 lg:px-8">
            <CatalogueClient
              categories={categories}
              products={products}
              key={initialCategory}
              initialCategory={initialCategory}
            />
          </div>
        </section>
      </main>
  );
}

function ProductsLoading() {
  return (
    <main>
      <section className="bg-deep-teal px-5 py-20">
        <div className="mx-auto h-32 max-w-7xl animate-pulse rounded-2xl bg-white/10" />
      </section>
      <section className="mx-auto grid max-w-7xl gap-5 px-5 py-16 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div
            className="h-80 animate-pulse rounded-2xl bg-slate-100"
            key={index}
          />
        ))}
      </section>
    </main>
  );
}

export default function ProductsPage(props: Props) {
  return (
    <div className="public-site min-h-screen bg-paper">
      <Header />
      <Suspense fallback={<ProductsLoading />}>
        <ProductsPageContent searchParams={props.searchParams} />
      </Suspense>
      <Footer />
    </div>
  );
}

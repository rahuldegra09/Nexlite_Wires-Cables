import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { notFound } from "next/navigation";

import Header from "@/components/header";
import Footer from "@/components/footer";
import ProductCard from "@/components/product-card";
import {
  getPublicCatalogue,
  getPublicProductById,
} from "@/lib/public-catalogue";

export const instant = false;

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getPublicProductById(slug);

  return {
    title: product?.name ?? "Cable Product",
    description:
      product?.description ??
      "Explore cable configurations and available size options from Nexlite.",
  };
}

async function ProductDetailsContent({ params }: Props) {
  const { slug } = await params;
  const { products } = await getPublicCatalogue();
  const product = products.find((item) => item.id === slug);

  if (!product) {
    notFound();
  }

  const relatedProducts = products
    .filter(
      (item) =>
        item.categoryId === product.categoryId && item.id !== product.id,
    )
    .slice(0, 3);

  return (
    <main>
      <section className="relative isolate overflow-hidden bg-gradient-to-b from-paper via-seafoam to-paper py-10 sm:py-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 top-24 -z-10 size-80 rounded-full bg-copper/[0.06] blur-3xl"
        />
        <div className="mx-auto w-full max-w-7xl px-5 sm:px-7 lg:px-8">
          <Link
            href="/products"
            className="mb-6 inline-flex items-center gap-2 rounded-full border border-warm-border bg-white/75 px-4 py-2 text-sm font-semibold text-stone shadow-sm transition hover:border-copper/30 hover:text-copper"
          >
            <ArrowLeft size={17} /> Back to Products
          </Link>

          <div className="grid items-start gap-8 lg:grid-cols-2 lg:gap-12">
            <div className="relative isolate grid min-h-[350px] place-items-center overflow-hidden rounded-[2rem] border border-warm-border/80 bg-white/75 p-3 shadow-[0_24px_70px_rgba(87,58,43,0.12)] backdrop-blur sm:min-h-[470px] sm:p-5">
              <div className="relative h-[320px] w-full overflow-hidden rounded-[1.5rem] bg-gradient-to-br from-paper to-seafoam sm:h-[430px]">
                {product.categoryImageUrl ? (
                  <Image
                    src={product.categoryImageUrl}
                    alt={`${product.name} cable`}
                    fill
                    unoptimized
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-contain p-4 sm:p-7"
                  />
                ) : (
                  <Image
                    src="/media/cable-product-placeholder.svg"
                    alt={`Illustrative cable profile for ${product.name}`}
                    fill
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-contain p-7"
                  />
                )}
              </div>
              <span className="absolute bottom-5 left-5 rounded-full border border-warm-border/80 bg-white/90 px-3 py-1.5 text-[10px] font-bold tracking-[0.12em] text-deep-teal shadow-sm backdrop-blur">
                {product.categoryLabel}
              </span>
              <span className="absolute right-5 top-5 rounded-full border border-copper/20 bg-white/90 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-stone shadow-sm backdrop-blur">
                {product.materialName}
              </span>
            </div>

            <div className="rounded-[2rem] border border-warm-border/80 bg-white/90 p-5 shadow-[0_24px_70px_rgba(87,58,43,0.1)] backdrop-blur sm:p-8">
              <h1 className="text-3xl font-bold leading-tight tracking-tight text-deep-teal sm:text-4xl">
                {product.name}
              </h1>
              <p className="mt-4 text-sm leading-7 text-stone">
                {product.description}
              </p>

              <h2 className="mt-7 text-base font-bold text-deep-teal">
                Catalogue specifications
              </h2>
              <dl className="mt-3 grid gap-2 border-t border-warm-border pt-3 sm:grid-cols-2">
                {product.specifications.map((specification) => (
                  <div
                    className="min-w-0 rounded-xl border border-warm-border/70 bg-paper/75 p-3.5"
                    key={specification.name}
                  >
                    <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-stone">
                      {specification.name}
                    </dt>
                    <dd className="mt-1.5 break-words text-sm font-semibold leading-5 text-deep-teal">
                      {specification.value}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="mt-6">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-base font-bold text-deep-teal">
                    Available sizes
                  </h2>
                  <span className="rounded-full bg-copper/10 px-2.5 py-1 text-[10px] font-bold text-copper">
                    {product.sizeOptions.length}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {product.sizeOptions.map((size) => (
                    <span
                      className="rounded-full border border-copper/20 bg-copper/[0.06] px-3 py-1.5 text-xs font-semibold text-deep-teal transition hover:border-copper/40 hover:bg-copper/10"
                      key={size}
                    >
                      {size} sq mm
                    </span>
                  ))}
                </div>
              </div>

              <Link
                href={`/contact?product=${product.id}`}
                aria-label={`Ask about ${product.name}`}
                className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-copper to-indigo-700 px-5 text-sm font-bold text-white shadow-lg shadow-copper/20 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-copper/25 sm:w-auto"
              >
                Ask about this product <ArrowRight size={18} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {relatedProducts.length > 0 && (
        <section className="py-16 sm:py-20">
          <div className="mx-auto w-full max-w-7xl px-5 sm:px-7 lg:px-8">
            <div className="mb-9">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-copper">
                Same cable family
              </span>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-deep-teal sm:text-4xl">
                More configurations
              </h2>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {relatedProducts.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}

function ProductDetailsLoading() {
  return (
    <main className="min-h-[65vh] animate-pulse bg-paper p-6 sm:p-12">
      <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-2">
        <div className="h-[430px] rounded-3xl bg-slate-200" />
        <div className="h-[430px] rounded-3xl bg-white" />
      </div>
    </main>
  );
}

export default function ProductDetailsPage(props: Props) {
  return (
    <div className="public-site min-h-screen bg-paper">
      <Header />
      <Suspense fallback={<ProductDetailsLoading />}>
        <ProductDetailsContent params={props.params} />
      </Suspense>
      <Footer />
    </div>
  );
}

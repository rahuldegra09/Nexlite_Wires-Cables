
"use client";

import { useMemo, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import ProductCard from "@/components/product-card";
import type { PublicCategory, PublicProduct } from "@/lib/public-catalogue";

export default function CatalogueClient({
  categories,
  products,
  initialCategory = "all",
}: {
  categories: PublicCategory[];
  products: PublicProduct[];
  initialCategory?: string;
}) {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] =
  useState(initialCategory);

  function selectCategory(category: string) {
    setSelectedCategory(category);
    const url = new URL(window.location.href);

    if (category === "all") {
      url.searchParams.delete("category");
    } else {
      url.searchParams.set("category", category);
    }

    window.history.replaceState(null, "", url);
  }

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesCategory =
        selectedCategory === "all" ||
        product.categoryId === selectedCategory;

      const searchText =
        `${product.name} ${product.materialName} ${product.categoryName} ${product.coreLabel ?? ""} ${product.sizeOptions.join(" ")} ${product.description}`
          .toLowerCase();

      const matchesSearch = searchText.includes(
        search.toLowerCase().trim()
      );

      return matchesCategory && matchesSearch;
    });
  }, [products, search, selectedCategory]);

  function clearFilters() {
    setSearch("");
    selectCategory("all");
  }

  return (
    <>
      <section className="rounded-3xl border border-white/80 bg-seafoam p-4 shadow-[9px_9px_22px_#e5d9d0,-9px_-9px_22px_#fffaf6] sm:p-5">
        <div className="flex max-w-2xl items-center gap-3 rounded-2xl bg-seafoam px-4 py-3.5 shadow-[inset_5px_5px_11px_#e5d9d0,inset_-5px_-5px_11px_#fffaf6] transition focus-within:ring-2 focus-within:ring-copper/30">
          <Search className="shrink-0 text-stone" size={19} />
          <label className="sr-only" htmlFor="catalogue-search">
            Search by material, cable family, core, or size
          </label>
          <input
            id="catalogue-search"
            type="search"
            className="w-full border-0 bg-transparent text-sm text-ink-teal outline-none placeholder:text-slate-400"
            placeholder="Search material, cable family, core, or size..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              className="grid size-8 shrink-0 place-items-center rounded-lg text-stone transition hover:bg-white hover:text-deep-teal"
              onClick={() => setSearch("")}
              aria-label="Clear search"
            >
              <X size={17} />
            </button>
          )}
        </div>

        <div className="mb-3 mt-6 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-deep-teal">
          <SlidersHorizontal size={18} />
          <span>Filter by category</span>
        </div>

        <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:overflow-visible sm:px-0 sm:pb-0">
          <div
            role="group"
            aria-label="Filter products by category"
            className="flex w-max min-w-full gap-2 sm:w-auto sm:min-w-0 sm:flex-wrap"
          >
          <button
            type="button"
            aria-pressed={selectedCategory === "all"}
            className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-3.5 py-2.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-copper focus-visible:ring-offset-2 sm:px-4 ${
              selectedCategory === "all"
                ? "border-deep-teal bg-deep-teal text-white shadow-[4px_4px_9px_#ead3c2,-4px_-4px_9px_#fffaf6]"
                : "border-white/80 bg-seafoam text-stone shadow-[4px_4px_9px_#e5d9d0,-4px_-4px_9px_#fffaf6] hover:text-deep-teal"
            }`}
            onClick={() => selectCategory("all")}
          >
            All Products
          </button>

          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              aria-pressed={selectedCategory === category.id}
              className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-3.5 py-2.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-copper focus-visible:ring-offset-2 sm:px-4 ${
                selectedCategory === category.id
                  ? "border-deep-teal bg-deep-teal text-white shadow-[4px_4px_9px_#ead3c2,-4px_-4px_9px_#fffaf6]"
                  : "border-white/80 bg-seafoam text-stone shadow-[4px_4px_9px_#e5d9d0,-4px_-4px_9px_#fffaf6] hover:text-deep-teal"
              }`}
              onClick={() => selectCategory(category.id)}
            >
              {category.displayName}
            </button>
          ))}
          </div>
        </div>
      </section>

      <div className="my-6 flex items-center justify-between gap-4" aria-live="polite">
        <p className="m-0 text-sm text-stone">
          Showing <strong>{filteredProducts.length}</strong> products
        </p>

        {(search || selectedCategory !== "all") && (
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-copper transition hover:bg-copper/5"
            onClick={clearFilters}
          >
            Clear filters <X size={15} />
          </button>
        )}
      </div>

      {filteredProducts.length > 0 ? (
        <div className="grid grid-cols-3 gap-[22px] max-[850px]:grid-cols-2 max-[650px]:grid-cols-1">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-warm-border bg-paper px-5 py-16 text-center">
          <Search className="mx-auto text-stone" size={34} />
          <h3 className="my-3 font-bold text-deep-teal">No products found</h3>
          <p className="my-3 text-sm text-stone">Try another search term or select a different category.</p>
          <button
            type="button"
            className="inline-flex min-h-[47px] items-center justify-center gap-[9px] rounded-xl border border-transparent bg-copper px-[22px] text-[13px] font-bold text-white transition duration-200 hover:-translate-y-0.5 hover:bg-indigo-700"
            onClick={clearFilters}
          >
            Clear Filters
          </button>
        </div>
      )}
    </>
  );
}

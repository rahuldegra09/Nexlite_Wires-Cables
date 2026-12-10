
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import type { PublicProduct } from "@/lib/public-catalogue";

export default function ProductCard({
  product,
}: {
  product: PublicProduct;
}) {
  return (
    <article className="group overflow-hidden rounded-3xl border border-white/70 bg-seafoam shadow-[9px_9px_22px_#e5d9d0,-9px_-9px_22px_#fffaf6] transition duration-300 hover:-translate-y-1 hover:shadow-[13px_13px_28px_#ead3c2,-13px_-13px_28px_#fffaf6]">
      <Link
        href={`/products/${product.id}`}
        className="relative block overflow-hidden p-4"
        aria-label={`View ${product.name}`}
      >
        <div className="relative h-52 overflow-hidden rounded-2xl bg-seafoam shadow-[inset_5px_5px_12px_#e5d9d0,inset_-5px_-5px_12px_#fffaf6]">
          {product.categoryImageUrl ? (
            <Image
              src={product.categoryImageUrl}
              alt={`${product.name} cable`}
              fill
              unoptimized
              sizes="(max-width: 650px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className="object-contain p-3 transition duration-500 group-hover:scale-[1.04]"
            />
          ) : (
            <Image
              src="/media/cable-product-placeholder.svg"
              alt={`Illustrative cable profile for ${product.name}`}
              fill
              sizes="(max-width: 650px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className="object-contain p-3 transition duration-500 group-hover:scale-[1.04]"
            />
          )}
          <span className="absolute bottom-2 left-2 rounded-full border border-white/70 bg-white/80 px-2.5 py-1 text-[9px] font-bold tracking-[0.12em] text-deep-teal backdrop-blur">
            {product.categoryLabel}
          </span>
          <span           className="absolute right-2 top-2 rounded-full bg-white/80 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-stone backdrop-blur">
            {product.materialName}
          </span>
        </div>
        <span className="absolute bottom-7 right-7 grid size-10 translate-y-1 place-items-center rounded-full bg-white text-deep-teal shadow-md transition duration-300 group-hover:translate-y-0 group-hover:bg-copper group-hover:text-white">
          <ArrowUpRight size={20} />
        </span>
      </Link>

      <div className="px-5 pb-6 pt-2 sm:px-6">
        <Link href={`/products/${product.id}`}>
          <h3 className="text-lg font-bold tracking-tight text-deep-teal transition group-hover:text-copper">
            {product.name}
          </h3>
        </Link>

        <p className="mt-2 min-h-11 text-sm leading-6 text-stone">
          {product.shortDescription}
        </p>

        <p className="mt-3 text-xs leading-5 text-stone">
          <span className="font-semibold text-deep-teal">Sizes: </span>
          {product.sizeOptions.slice(0, 4).join(" · ")} sq mm
          {product.sizeOptions.length > 4 &&
            ` · +${product.sizeOptions.length - 4} more`}
        </p>

        <Link
          href={`/products/${product.id}`}
          className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-deep-teal transition hover:text-copper"
        >
          Product details <ArrowUpRight size={16} />
        </Link>
      </div>
    </article>
  );
}

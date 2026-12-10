import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Cable } from "lucide-react";
import { cacheLife } from "next/cache";

const exploreLinks = [
  { label: "Home", href: "/" },
  { label: "Product catalogue", href: "/products" },
];

const companyLinks = [
  { label: "About Nexlite", href: "/about" },
  { label: "Contact", href: "/contact" },
  { label: "Team sign in", href: "/admin/login" },
];

async function getCurrentYear() {
  "use cache";
  cacheLife("max");
  return new Date().getFullYear();
}

function FooterLink({
  href,
  label,
}: {
  href: string;
  label: string;
}) {
  return (
    <Link
      className="group inline-flex w-fit items-center gap-2 py-0.5 text-xs text-slate-300 transition duration-200 hover:translate-x-1 hover:text-white focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-copper-light"
      href={href}
    >
      <span className="size-1 rounded-full bg-copper/70 transition-colors group-hover:bg-copper-light" />
      {label}
      <ArrowUpRight
        aria-hidden="true"
        size={12}
        className="opacity-0 transition-opacity group-hover:opacity-70"
      />
    </Link>
  );
}

export default async function Footer() {
  const currentYear = await getCurrentYear();
  return (
    <footer className="relative isolate overflow-hidden bg-deep-teal text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_88%_12%,rgba(227,72,50,0.16),transparent_34%),radial-gradient(ellipse_at_8%_100%,rgba(249,115,22,0.09),transparent_36%)]"
      />
      <div className="relative h-px bg-gradient-to-r from-transparent via-copper-light/80 to-transparent" />

      <div className="relative mx-auto w-full max-w-6xl px-5 sm:px-7 lg:px-8">
        <div className="grid gap-x-8 gap-y-6 border-b border-white/10 py-7 sm:grid-cols-2 sm:gap-x-10 sm:gap-y-7 md:grid-cols-[minmax(0,1.3fr)_minmax(140px,0.7fr)_minmax(140px,0.7fr)] md:py-8">
          <div className="sm:col-span-2 md:col-span-1">
            <Link
              href="/"
              aria-label="Nexlite Wires & Cables home"
              className="inline-flex rounded-xl outline-none transition hover:opacity-85 focus-visible:ring-2 focus-visible:ring-copper-light"
            >
              <Image
                src="/nexlite-logo.png"
                alt="Nexlite Wires & Cables"
                width={1513}
                height={911}
                className="h-auto w-32 object-contain sm:w-36"
              />
            </Link>
            <p className="mt-3 max-w-sm text-xs leading-5 text-slate-300">
              Electrical wire and cable options for homes, projects, and
              industrial applications.
            </p>
          </div>

          <nav aria-label="Explore products">
            <h2 className="text-[10px] font-bold uppercase tracking-[0.2em] text-copper-light">
              Explore
            </h2>
            <div className="mt-3 grid gap-1">
              {exploreLinks.map((item) => (
                <FooterLink
                  href={item.href}
                  key={item.label}
                  label={item.label}
                />
              ))}
            </div>
          </nav>

          <nav aria-label="Company links">
            <h2 className="text-[10px] font-bold uppercase tracking-[0.2em] text-copper-light">
              Company
            </h2>
            <div className="mt-3 grid gap-1">
              {companyLinks.map((item) => (
                <FooterLink
                  href={item.href}
                  key={item.href}
                  label={item.label}
                />
              ))}
            </div>
          </nav>
        </div>

        <div className="flex flex-col gap-2 py-3 text-[10px] text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <span>
            © {currentYear} Nexlite Wires &amp; Cables. All rights reserved.
          </span>
          <span className="inline-flex items-center gap-2 font-medium tracking-[0.13em] text-slate-500">
            <Cable size={13} className="text-copper-light" />
            WIRES · CABLES · CONNECTIONS
          </span>
        </div>
      </div>
    </footer>
  );
}

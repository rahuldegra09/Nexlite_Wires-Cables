import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import Header from "@/components/header";
import Footer from "@/components/footer";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "Learn about Nexlite Wires & Cables and find the company's business and contact details.",
};

type CompanyDetail = {
  label: string;
  value: string;
  href?: string;
};

async function AboutContent() {
  const profile = await prisma.companyProfile.findUnique({
    where: { id: "default" },
    select: {
      companyName: true,
      legalName: true,
      gstin: true,
      phone: true,
      email: true,
      address: true,
      city: true,
      state: true,
      postalCode: true,
    },
  });

  const companyName = profile?.companyName?.trim() || "Nexlite Wires & Cables";
  const companyInitial = companyName.trim().charAt(0).toUpperCase() || "N";
  const address = [
    profile?.address,
    [profile?.city, profile?.state, profile?.postalCode]
      .filter(Boolean)
      .join(", "),
  ]
    .filter(Boolean)
    .join(", ");
  const phone = profile?.phone?.trim();
  const email = profile?.email?.trim();
  const companyDetails: CompanyDetail[] = [
    { label: "Company name", value: companyName },
    ...(profile?.legalName?.trim()
      ? [{ label: "Legal name", value: profile.legalName.trim() }]
      : []),
    ...(profile?.gstin?.trim()
      ? [{ label: "GSTIN", value: profile.gstin.trim() }]
      : []),
    ...(address ? [{ label: "Business address", value: address }] : []),
    ...(email
      ? [{ label: "Email", value: email, href: `mailto:${email}` }]
      : []),
    ...(phone
      ? [
          {
            label: "Phone",
            value: phone,
            href: `tel:${phone.replace(/[^\d+]/g, "")}`,
          },
        ]
      : []),
  ];

  return (
    <main>
      <section className="relative isolate overflow-hidden bg-paper">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_82%_35%,rgba(227,72,50,0.1),transparent_38%),linear-gradient(110deg,transparent_60%,rgba(249,115,22,0.06))]"
        />
        <div className="relative mx-auto grid min-h-[480px] w-full max-w-7xl items-center gap-8 px-5 py-14 sm:px-7 sm:py-16 md:grid-cols-[1.2fr_0.8fr] lg:px-8">
          <div className="max-w-3xl">
            <p className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.22em] text-copper">
              <span className="h-px w-8 bg-copper" />
              About the company
            </p>
            <h1 className="mt-6 text-[clamp(3rem,7vw,6.2rem)] font-bold leading-[0.96] tracking-[-0.07em] text-deep-teal">
              Meet
              <span className="mt-1 block text-copper">{companyName}.</span>
            </h1>
            <p className="mt-6 max-w-xl text-sm leading-7 text-stone sm:text-base">
              {companyName} works in electrical wires and cables. This page
              introduces our company and shares the business details and direct
              contact information customers need.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <a
                href="#company-information"
                className="group inline-flex min-h-11 items-center gap-2 rounded-full bg-deep-teal px-5 text-sm font-bold text-white transition hover:bg-copper"
              >
                Company details
                <ArrowDown
                  size={15}
                  className="transition-transform group-hover:translate-y-0.5"
                />
              </a>
              <Link
                href="/contact"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-deep-teal transition hover:text-copper"
              >
                Contact us <ArrowUpRight size={15} />
              </Link>
            </div>
          </div>

          <div className="relative mx-auto flex aspect-square w-full max-w-[340px] items-center justify-center">
            <div
              aria-hidden="true"
              className="absolute inset-[8%] rounded-full border border-warm-border"
            />
            <div
              aria-hidden="true"
              className="absolute inset-[20%] rounded-full border border-copper/20"
            />
            <div
              aria-hidden="true"
              className="absolute inset-[31%] rounded-full bg-copper/[0.07]"
            />
            <span
              aria-hidden="true"
              className="relative -translate-y-2 text-[clamp(10rem,23vw,16rem)] font-black leading-none tracking-[-0.12em] text-copper"
            >
              {companyInitial}
            </span>
            <span className="absolute bottom-[12%] left-1/2 -translate-x-1/2 whitespace-nowrap border-t border-copper/30 pt-3 text-[9px] font-bold uppercase tracking-[0.22em] text-stone">
              Company profile
            </span>
          </div>
        </div>
      </section>

      <section
        className="bg-white py-16 sm:py-20"
        id="company-information"
        aria-labelledby="company-information-heading"
      >
        <div className="mx-auto grid w-full max-w-7xl gap-9 px-5 sm:px-7 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16 lg:px-8">
          <div>
            <p className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.2em] text-copper">
              <span className="h-px w-8 bg-copper" />
              Company information
            </p>
            <h2
              className="mt-4 max-w-md text-3xl font-bold leading-tight tracking-tight text-deep-teal sm:text-4xl"
              id="company-information-heading"
            >
              The details behind the name.
            </h2>
            <p className="mt-4 max-w-md text-sm leading-7 text-stone">
              Find the registered business details and contact channels for{" "}
              {companyName} below.
            </p>
          </div>

          <dl className="divide-y divide-warm-border border-y border-warm-border">
            {companyDetails.map((detail) => (
              <div
                className="grid gap-1 py-4 sm:grid-cols-[10rem_1fr] sm:gap-6"
                key={detail.label}
              >
                <dt className="text-[10px] font-bold uppercase tracking-[0.14em] text-stone">
                  {detail.label}
                </dt>
                <dd className="break-words text-sm font-semibold leading-6 text-deep-teal">
                  {detail.href ? (
                    <a
                      className="transition hover:text-copper"
                      href={detail.href}
                    >
                      {detail.value}
                    </a>
                  ) : (
                    detail.value
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </main>
  );
}

function AboutLoading() {
  return (
    <main className="min-h-[65vh] animate-pulse bg-paper">
      <div className="h-[420px] bg-seafoam" />
      <div className="mx-auto mt-12 h-48 max-w-5xl border-y border-warm-border bg-white" />
    </main>
  );
}

export default function AboutPage() {
  return (
    <div className="public-site min-h-screen bg-paper">
      <Header />
      <Suspense fallback={<AboutLoading />}>
        <AboutContent />
      </Suspense>
      <Footer />
    </div>
  );
}

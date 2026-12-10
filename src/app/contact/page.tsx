import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Cable,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from "lucide-react";
import Header from "@/components/header";
import Footer from "@/components/footer";
import WireCoil from "@/components/wire-coil";
import ContactForm from "@/app/contact/contact-form";
import { getPublicCatalogue } from "@/lib/public-catalogue";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Contact Us",
  description: "Contact Nexlite about wire and cable product enquiries.",
};

async function ContactDetails() {
  const [{ categories, products }, profile] = await Promise.all([
    getPublicCatalogue(),
    prisma.companyProfile.findUnique({
      where: { id: "default" },
      select: {
        companyName: true,
        email: true,
        phone: true,
        address: true,
        city: true,
        state: true,
        postalCode: true,
      },
    }),
  ]);
  const contactEmail = profile?.email?.trim() || null;
  const phone = profile?.phone?.trim() || null;
  const address = [
    profile?.address,
    [profile?.city, profile?.state, profile?.postalCode]
      .filter(Boolean)
      .join(", "),
  ]
    .filter(Boolean)
    .join(", ");

  return (
      <>
        <section className="bg-seafoam py-12 sm:py-16 lg:py-20">
          <div className="mx-auto grid w-full max-w-7xl gap-8 px-5 sm:px-7 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14 lg:px-8">
            <aside className="space-y-6">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-copper">
                  Product guidance
                </p>
                <h2 className="mt-2 text-2xl font-bold tracking-tight text-deep-teal sm:text-3xl">
                  Start with your application.
                </h2>
                <p className="mt-3 text-sm leading-6 text-stone">
                  Mention the type of cable, specifications, or use case you
                  have in mind. You can also browse the catalogue first.
                </p>
              </div>

              {(contactEmail || phone || address) && (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                  {contactEmail && (
                    <a
                      className="group flex min-w-0 items-center gap-3 rounded-2xl border border-white/80 bg-paper p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                      href={`mailto:${contactEmail}`}
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-copper/10 text-copper">
                        <Mail size={18} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-stone">
                          Email
                        </span>
                        <span className="mt-1 block break-all text-sm font-semibold text-deep-teal group-hover:text-copper">
                          {contactEmail}
                        </span>
                      </span>
                    </a>
                  )}
                  {phone && (
                    <a
                      className="group flex min-w-0 items-center gap-3 rounded-2xl border border-white/80 bg-paper p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                      href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-copper/10 text-copper">
                        <Phone size={18} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-stone">
                          Call
                        </span>
                        <span className="mt-1 block text-sm font-semibold text-deep-teal group-hover:text-copper">
                          {phone}
                        </span>
                      </span>
                    </a>
                  )}
                  {address && (
                    <div className="flex items-start gap-3 rounded-2xl border border-white/80 bg-paper p-4 shadow-sm sm:col-span-2 lg:col-span-1">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-copper/10 text-copper">
                        <MapPin size={18} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-stone">
                          Address
                        </span>
                        <span className="mt-1 block text-sm leading-6 text-deep-teal">
                          {address}
                        </span>
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div               className="rounded-3xl border border-white/80 bg-seafoam p-5 shadow-[8px_8px_18px_#e5d9d0,-8px_-8px_18px_#fffaf6]">
                <div className="flex items-center gap-2 text-sm font-bold text-deep-teal">
                  <Cable size={17} className="text-copper" />
                  Browse by cable family
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {categories.map((category) => (
                    <Link
                      className="rounded-full border border-warm-border bg-paper px-3 py-1.5 text-xs font-medium text-stone transition hover:border-copper/40 hover:bg-white hover:text-deep-teal"
                      href={`/products?category=${category.id}`}
                      key={category.id}
                    >
                      {category.displayName}
                    </Link>
                  ))}
                  {categories.length === 0 && (
                    <span className="text-xs text-stone">
                      No cable families are available yet.
                    </span>
                  )}
                </div>
              </div>

              <Link
                href="/products"
                className="inline-flex items-center gap-2 text-sm font-bold text-deep-teal transition hover:text-copper"
              >
                View product specifications <ArrowRight size={16} />
              </Link>
            </aside>

            <Suspense
              fallback={
                <div className="min-h-96 animate-pulse rounded-3xl border border-warm-border bg-paper p-6">
                  <div className="h-6 w-40 rounded bg-slate-200" />
                  <div className="mt-6 space-y-4">
                    <div className="h-12 rounded-xl bg-slate-200" />
                    <div className="h-12 rounded-xl bg-slate-200" />
                    <div className="h-32 rounded-xl bg-slate-200" />
                  </div>
                </div>
              }
            >
              <ContactForm
                products={products.map(({ id, name }) => ({ id, name }))}
                contactEmail={contactEmail}
              />
            </Suspense>
          </div>
        </section>
      </>
  );
}

function ContactDetailsLoading() {
  return (
    <section className="min-h-[65vh] animate-pulse bg-paper p-8">
      <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="h-72 rounded-2xl bg-slate-200" />
        <div className="h-96 rounded-3xl bg-white" />
      </div>
    </section>
  );
}

export default function ContactPage() {
  return (
    <div className="public-site min-h-screen bg-paper">
      <Header />
      <main>
        <section className="relative isolate overflow-hidden bg-deep-teal text-white">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_78%_48%,rgba(227,72,50,0.18),transparent_35%)]"
          />
          <div className="relative mx-auto grid min-h-[350px] w-full max-w-7xl items-center gap-8 px-5 py-12 sm:px-7 md:grid-cols-[1fr_260px] lg:px-8">
            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-copper-light/25 bg-copper-light/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-copper-light">
                <MessageCircle size={13} />
                Let&apos;s connect
              </span>
              <h1 className="mt-5 text-[clamp(2.4rem,5vw,4rem)] font-bold leading-[1.02] tracking-[-0.045em]">
                Tell us about your
                <span className="block text-copper-light">cable requirement.</span>
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base">
                Share what you&apos;re looking for and explore the Nexlite range
                with our team.
              </p>
            </div>
            <div className="hidden justify-self-end md:block">
              <WireCoil className="w-56 opacity-90" />
            </div>
          </div>
        </section>
        <Suspense fallback={<ContactDetailsLoading />}>
          <ContactDetails />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}

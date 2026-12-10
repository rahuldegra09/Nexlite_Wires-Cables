
"use client";

import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowUpRight, FileText } from "lucide-react";

type ProductOption = {
  id: string;
  name: string;
};

export default function ContactForm({
  products,
  contactEmail,
}: {
  products: ProductOption[];
  contactEmail: string | null;
}) {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState("");

  const productId = searchParams.get("product") ?? "";
  const product =
    products.find((item) => item.id === productId)?.name ?? productId;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!contactEmail) return;

    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const phone = String(formData.get("phone") ?? "").trim();
    const productInterest = String(formData.get("product") ?? "").trim();
    const requirements = String(formData.get("message") ?? "").trim();
    const subject = productInterest
      ? `Product enquiry: ${productInterest}`
      : "Product enquiry for Nexlite";
    const body = [
      `Name: ${name}`,
      `Email: ${email}`,
      `Phone: ${phone || "Not provided"}`,
      `Product of interest: ${productInterest || "Not specified"}`,
      "",
      "Requirements:",
      requirements,
    ].join("\n");

    setStatus(
      "Your email app should open with this enquiry prepared. Review it and select Send.",
    );
    window.location.href = `mailto:${contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  return (
    <form
      className="grid gap-5 rounded-3xl border border-white/80 bg-seafoam p-5 shadow-[10px_10px_24px_#e5d9d0,-10px_-10px_24px_#fffaf6] sm:p-7"
      method="post"
      onSubmit={handleSubmit}
    >
      <div className="flex items-start gap-3 border-b border-warm-border pb-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-seafoam text-copper shadow-[inset_4px_4px_9px_#e5d9d0,inset_-4px_-4px_9px_#fffaf6]">
          <FileText size={18} />
        </span>
        <div>
          <h2 className="text-lg font-bold text-deep-teal">Enquiry details</h2>
          <p className="mt-1 text-xs leading-5 text-stone">
            Share a few details so we can understand what you are looking for.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-xs font-bold text-deep-teal">
          Your name
          <input
            className="w-full rounded-xl border border-white/70 bg-seafoam px-3.5 py-3 text-sm text-ink-teal shadow-[inset_4px_4px_9px_#e5d9d0,inset_-4px_-4px_9px_#fffaf6] outline-none transition placeholder:text-slate-400 focus:ring-2 focus:ring-copper/30"
            name="name"
            type="text"
            autoComplete="name"
            maxLength={100}
            placeholder="Enter your name"
            required
          />
        </label>

        <label className="grid gap-2 text-xs font-bold text-deep-teal">
          Email address
          <input
            className="w-full rounded-xl border border-white/70 bg-seafoam px-3.5 py-3 text-sm text-ink-teal shadow-[inset_4px_4px_9px_#e5d9d0,inset_-4px_-4px_9px_#fffaf6] outline-none transition placeholder:text-slate-400 focus:ring-2 focus:ring-copper/30"
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            placeholder="Enter your email"
            required
          />
        </label>

        <label className="grid gap-2 text-xs font-bold text-deep-teal">
          Phone number <span className="font-normal text-stone">(optional)</span>
          <input
            className="w-full rounded-xl border border-white/70 bg-seafoam px-3.5 py-3 text-sm text-ink-teal shadow-[inset_4px_4px_9px_#e5d9d0,inset_-4px_-4px_9px_#fffaf6] outline-none transition placeholder:text-slate-400 focus:ring-2 focus:ring-copper/30"
            name="phone"
            type="tel"
            autoComplete="tel"
            maxLength={30}
            placeholder="Enter your phone number"
          />
        </label>

        <label className="grid gap-2 text-xs font-bold text-deep-teal">
          Product of interest
          <input
            className="w-full rounded-xl border border-white/70 bg-seafoam px-3.5 py-3 text-sm text-ink-teal shadow-[inset_4px_4px_9px_#e5d9d0,inset_-4px_-4px_9px_#fffaf6] outline-none transition placeholder:text-slate-400 focus:ring-2 focus:ring-copper/30"
            name="product"
            type="text"
            defaultValue={product}
            maxLength={160}
            placeholder="Which cable are you interested in?"
          />
        </label>

        <label className="grid gap-2 text-xs font-bold text-deep-teal sm:col-span-2">
          Your requirements
          <textarea
            className="w-full resize-y rounded-xl border border-white/70 bg-seafoam px-3.5 py-3 text-sm text-ink-teal shadow-[inset_4px_4px_9px_#e5d9d0,inset_-4px_-4px_9px_#fffaf6] outline-none transition placeholder:text-slate-400 focus:ring-2 focus:ring-copper/30"
            name="message"
            rows={5}
            maxLength={3000}
            placeholder="Tell us about your application, preferred size, or quantity..."
            required
          />
        </label>
      </div>

      <button
        type="submit"
        disabled={!contactEmail}
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-copper px-5 text-sm font-bold text-white shadow-lg shadow-copper/15 transition hover:-translate-y-0.5 hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-copper focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {contactEmail ? "Open email to send enquiry" : "Email contact is unavailable"}
        <ArrowUpRight size={16} />
      </button>

      <p className="m-0 text-center text-xs leading-5 text-stone" role="status" aria-live="polite">
        {status ||
          (contactEmail
            ? "Your email app will open with these details prepared. Nothing is sent until you review and send the email."
            : "Please use the business contact details on this page to get in touch.")}
      </p>
    </form>
  );
}

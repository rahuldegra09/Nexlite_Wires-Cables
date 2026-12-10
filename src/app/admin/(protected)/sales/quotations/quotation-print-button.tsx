"use client";

import { printSinglePage } from "@/lib/print-single-page";

export default function QuotationPrintButton() {
  return (
    <button
      type="button"
      onClick={() => printSinglePage("quotation-print", 279)}
      className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700"
    >
      Print / Save PDF
    </button>
  );
}

"use client";

import { printSinglePage } from "@/lib/print-single-page";

export default function PrintInvoiceButton() {
  return (
    <button
      type="button"
      onClick={() => printSinglePage("invoice-print", 283)}
      className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
    >
      Print / Save PDF
    </button>
  );
}
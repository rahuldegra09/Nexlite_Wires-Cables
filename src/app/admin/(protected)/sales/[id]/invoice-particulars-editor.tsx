"use client";

import { useActionState, useEffect, useState } from "react";
import { ChevronDown, Save } from "lucide-react";
import { notifyAdminError } from "@/components/admin/dashboard-action-feedback";
import {
  saveInvoiceParticulars,
  type InvoiceParticularsActionState,
  type InvoiceParticularsFormValues,
} from "../actions";
import { useBusyIndicator } from "@/components/admin/busy-indicator";

const initialState: InvoiceParticularsActionState = { message: "" };
const fieldClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
const fields = [
  ["deliveryNote", "Delivery note", "text"],
  ["paymentTerms", "Mode / terms of payment", "text"],
  ["referenceNumber", "Reference no.", "text"],
  ["referenceDate", "Reference date", "date"],
  ["otherReferences", "Other references", "text"],
  ["buyerOrderNumber", "Buyer's order no.", "text"],
  ["buyerOrderDate", "Buyer's order date", "date"],
  ["dispatchDocNumber", "Dispatch document no.", "text"],
  ["deliveryNoteDate", "Delivery note date", "date"],
  ["dispatchDate", "Dispatch date", "date"],
  ["dispatchedThrough", "Dispatched through", "text"],
  ["destination", "Destination", "text"],
  ["deliveryTerms", "Terms of delivery", "text"],
] as const satisfies ReadonlyArray<
  [keyof InvoiceParticularsFormValues, string, "text" | "date"]
>;

export default function InvoiceParticularsEditor({
  saleId,
  initialValues,
}: {
  saleId: string;
  initialValues: InvoiceParticularsFormValues;
}) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(initialValues);
  const [state, formAction, pending] = useActionState(
    saveInvoiceParticulars,
    initialState,
  );
  useBusyIndicator(pending);
  useEffect(() => {
    if (state.message) notifyAdminError(state.message);
  }, [state]);

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm print:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="invoice-particulars-form"
        onClick={() => setOpen((current) => !current)}
        className="flex w-full items-center justify-between gap-3 p-4 text-left transition hover:bg-slate-50 sm:p-5"
      >
        <span>
          <span className="block font-semibold text-slate-900">
            Delivery, order & reference details
          </span>
          <span className="mt-1 block text-sm text-slate-500">
            Saved invoice details are loaded here. Complete any missing fields
            before printing.
          </span>
        </span>
        <ChevronDown
          size={18}
          aria-hidden="true"
          className={`shrink-0 text-slate-500 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <form
          aria-busy={pending}
          id="invoice-particulars-form"
          action={formAction}
          className="space-y-4 border-t border-slate-100 p-4 sm:p-5"
        >
          <input type="hidden" name="saleId" value={saleId} />
          {state.message && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800"
            >
              {state.message}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {fields.map(([name, label, type]) => (
              <label
                key={name}
                className="space-y-1.5 text-xs font-medium text-slate-600"
              >
                {label}
                <input
                  name={name}
                  type={type}
                  maxLength={type === "text" ? 160 : undefined}
                  value={values[name]}
                  onChange={(event) =>
                    setValues((current) => ({
                      ...current,
                      [name]: event.target.value,
                    }))
                  }
                  className={fieldClass}
                />
              </label>
            ))}
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={pending}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60"
            >
              <Save size={16} aria-hidden="true" />
              {pending ? "Saving…" : "Save invoice details"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

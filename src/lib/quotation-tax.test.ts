import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateInvoiceTax } from "@/lib/invoice-tax";
import { getQuotationTaxKind } from "@/lib/quotation-tax";

describe("quotation GST", () => {
  it("uses configured intrastate rates as separate CGST and SGST amounts", () => {
    const taxKind = getQuotationTaxKind({
      sellerGstin: "29ABCDE1234F1Z5",
      buyerGstin: null,
      sellerState: "Karnataka",
      buyerState: "Karnataka",
    });
    const result = calculateInvoiceTax(
      [
        {
          lineTotal: 100,
          cgstRate: 6,
          sgstRate: 6,
          igstRate: 12,
        },
      ],
      0,
      taxKind,
    );

    assert.equal(taxKind, "INTRA");
    assert.equal(result.taxAmount, 12);
    assert.equal(result.totalAmount, 112);
    assert.equal(result.lines[0].cgstAmount, 6);
    assert.equal(result.lines[0].sgstAmount, 6);
    assert.equal(result.lines[0].igstAmount, 0);
  });

  it("uses GSTIN state codes before state names for interstate quotations", () => {
    assert.equal(
      getQuotationTaxKind({
        sellerGstin: "29ABCDE1234F1Z5",
        buyerGstin: "27ABCDE1234F1Z5",
        sellerState: "Karnataka",
        buyerState: "Karnataka",
      }),
      "INTER",
    );
    assert.equal(
      getQuotationTaxKind({
        sellerGstin: null,
        buyerGstin: null,
        sellerState: null,
        buyerState: null,
      }),
      null,
    );
  });
});

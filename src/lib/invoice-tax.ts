export type InvoiceTaxInput = {
  lineTotal: number;
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
};

export type InvoiceTaxLine = {
  taxableValue: number;
  cgstRate: number;
  cgstAmount: number;
  sgstRate: number;
  sgstAmount: number;
  igstRate: number;
  igstAmount: number;
};

export type InvoiceTaxCalculation = {
  lines: InvoiceTaxLine[];
  taxAmount: number;
  totalAmount: number;
  taxKind: "INTRA" | "INTER" | null;
};

const cents = (value: number) => Math.round(value * 100);
const rupees = (value: number) => value / 100;

export function getTaxKind({
  sellerGstin,
  buyerGstin,
  sellerState,
  buyerState,
}: {
  sellerGstin: string | null | undefined;
  buyerGstin: string | null | undefined;
  sellerState: string | null | undefined;
  buyerState: string | null | undefined;
}): "INTRA" | "INTER" | null {
  const sellerCode = sellerGstin?.slice(0, 2);
  const buyerCode = buyerGstin?.slice(0, 2);

  if (sellerCode && buyerCode) {
    return sellerCode === buyerCode ? "INTRA" : "INTER";
  }

  if (sellerState && buyerState) {
    return sellerState.trim().toLocaleLowerCase() ===
      buyerState.trim().toLocaleLowerCase()
      ? "INTRA"
      : "INTER";
  }

  return null;
}

export function calculateInvoiceTax(
  items: InvoiceTaxInput[],
  discount: number,
  taxKind: "INTRA" | "INTER" | null,
): InvoiceTaxCalculation {
  const lineCents = items.map((item) => cents(item.lineTotal));
  const subtotalCents = lineCents.reduce((total, value) => total + value, 0);
  const discountCents = Math.min(
    Math.max(0, cents(discount)),
    subtotalCents,
  );
  const discountAllocations = lineCents.map((lineValue) =>
    subtotalCents === 0
      ? 0
      : Math.floor((discountCents * lineValue) / subtotalCents),
  );
  let remainder = discountCents - discountAllocations.reduce(
    (total, value) => total + value,
    0,
  );
  const remainderOrder = lineCents
    .map((lineValue, index) => ({
      index,
      fraction:
        subtotalCents === 0
          ? 0
          : ((discountCents * lineValue) % subtotalCents) / subtotalCents,
    }))
    .sort((left, right) => right.fraction - left.fraction);
  for (const { index } of remainderOrder) {
    if (remainder <= 0) break;
    if (discountAllocations[index] < lineCents[index]) {
      discountAllocations[index] += 1;
      remainder -= 1;
    }
  }

  const lines = items.map((item, index): InvoiceTaxLine => {
    const taxableCents = lineCents[index] - discountAllocations[index];
    const cgstCents =
      taxKind === "INTRA"
        ? Math.round((taxableCents * item.cgstRate) / 100)
        : 0;
    const sgstCents =
      taxKind === "INTRA"
        ? Math.round((taxableCents * item.sgstRate) / 100)
        : 0;
    const igstCents =
      taxKind === "INTER"
        ? Math.round((taxableCents * item.igstRate) / 100)
        : 0;

    return {
      taxableValue: rupees(taxableCents),
      cgstRate: taxKind === "INTRA" ? item.cgstRate : 0,
      cgstAmount: rupees(cgstCents),
      sgstRate: taxKind === "INTRA" ? item.sgstRate : 0,
      sgstAmount: rupees(sgstCents),
      igstRate: taxKind === "INTER" ? item.igstRate : 0,
      igstAmount: rupees(igstCents),
    };
  });

  const taxAmount = lines.reduce(
    (total, line) =>
      total +
      cents(line.cgstAmount) +
      cents(line.sgstAmount) +
      cents(line.igstAmount),
    0,
  );
  const taxableTotal = lines.reduce(
    (total, line) => total + cents(line.taxableValue),
    0,
  );

  return {
    lines,
    taxAmount: rupees(taxAmount),
    totalAmount: rupees(taxableTotal + taxAmount),
    taxKind,
  };
}

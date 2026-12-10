import { getTaxKind } from "@/lib/invoice-tax";

export function getQuotationTaxKind(
  input: {
    sellerGstin: string | null | undefined;
    buyerGstin: string | null | undefined;
    sellerState: string | null | undefined;
    buyerState: string | null | undefined;
  },
): "INTRA" | "INTER" | null {
  return getTaxKind(input);
}

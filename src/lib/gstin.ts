export const GSTIN_PATTERN =
  /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export function normalizeGstin(value: string) {
  const gstin = value.trim().toUpperCase();
  if (!gstin) return null;
  if (!GSTIN_PATTERN.test(gstin)) {
    throw new Error("Enter a valid 15-character GSTIN.");
  }
  return gstin;
}

export function stateCodeFromGstin(gstin: string | null | undefined) {
  return gstin && GSTIN_PATTERN.test(gstin) ? gstin.slice(0, 2) : null;
}

export const paymentMethods = [
  { value: "CASH", label: "Cash" },
  { value: "UPI", label: "UPI" },
  { value: "BANK_TRANSFER", label: "Bank transfer" },
  { value: "CARD", label: "Card" },
  { value: "CHEQUE", label: "Cheque" },
] as const;

export function paymentMethodLabel(value: string) {
  return paymentMethods.find((method) => method.value === value)?.label ?? value;
}

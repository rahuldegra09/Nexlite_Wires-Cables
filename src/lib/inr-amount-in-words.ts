function numberWordsUnderThousand(value: number): string {
  const ones = [
    "",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ];
  const tens = [
    "",
    "",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety",
  ];
  const parts: string[] = [];
  let remainder = value;

  if (remainder >= 100) {
    parts.push(`${ones[Math.floor(remainder / 100)]} Hundred`);
    remainder %= 100;
  }
  if (remainder >= 20) {
    parts.push(tens[Math.floor(remainder / 10)]);
    remainder %= 10;
  }
  if (remainder > 0) parts.push(ones[remainder]);
  return parts.join(" ");
}

function numberWords(value: number): string {
  if (value < 1_000) return numberWordsUnderThousand(value);
  const groups: Array<[number, string]> = [
    [10_000_000, "Crore"],
    [100_000, "Lakh"],
    [1_000, "Thousand"],
  ];
  for (const [size, label] of groups) {
    if (value >= size) {
      const count = Math.floor(value / size);
      const remainder = value % size;
      return `${numberWords(count)} ${label}${
        remainder ? ` ${numberWords(remainder)}` : ""
      }`;
    }
  }
  return numberWordsUnderThousand(value);
}

export function amountInWords(value: number) {
  const totalPaise = Math.max(0, Math.round(value * 100));
  const rupees = Math.floor(totalPaise / 100);
  const paise = totalPaise % 100;
  const rupeeWords = rupees ? numberWords(rupees) : "Zero";
  const paiseWords =
    paise > 0 ? ` and ${numberWordsUnderThousand(paise)} Paise` : "";
  return `INR ${rupeeWords} Rupees${paiseWords} Only`;
}

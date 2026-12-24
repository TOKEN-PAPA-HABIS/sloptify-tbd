// Finds the numbers in a text that must be true: amounts of money and percentages.

const units: Record<string, number> = { ribu: 1e3, rb: 1e3, k: 1e3, juta: 1e6, jt: 1e6 };
const NUMBER =
  /(?:(?<currency>\b(?:rp|idr))\.?\s*)?(?<![\d.,])(?<digits>\d[\d.,]*)(?:\s*(?<unit>ribu|rb|k|juta|jt)(?:an)?\b)?/gi;
const GROUPED = /^\d{1,3}(?:[.,]\d{3})+$/;
const PERCENTAGE = /(\d+(?:[.,]\d+)?)\s*(?:%|persen\b|percent\b)/gi;

/**
 * Amounts in rupiah, as sellers write them: "Rp25.000", "25rb", "1,5 juta". A bare "25.000" counts
 * too, so an invented "10.000 pelanggan" is found as well.
 */
export function amountsIn(text: string): number[] {
  return [...text.matchAll(NUMBER)].flatMap(({ groups }) => {
    const { currency, digits, unit } = groups!;
    // Without the full stop of the sentence, and without the cents of "25.000,00".
    const number = digits!.replace(/[.,]+$/, "").replace(/([.,]\d{3})[.,]\d{1,2}$/, "$1");
    const grouped = GROUPED.test(number);
    if (!currency && !unit && !grouped) return [];
    const value = Number(grouped ? number.replace(/[.,]/g, "") : number.replace(",", "."));
    return Number.isNaN(value) ? [] : [Math.round(value * (unit ? units[unit.toLowerCase()]! : 1))];
  });
}

export const percentagesIn = (text: string): number[] =>
  [...text.matchAll(PERCENTAGE)].map(([, number]) => Number(number!.replace(",", ".")));

/** A product's price and, with a discount, the new price and what it saves. */
export function amountsOf(priceIdr: number | null, discountPercent: number | null): number[] {
  if (priceIdr === null) return [];
  if (discountPercent === null) return [priceIdr];
  const saved = Math.round((priceIdr * discountPercent) / 100);
  return [priceIdr, priceIdr - saved, saved];
}

export const formatRupiah = (amount: number) => `Rp${amount.toLocaleString("id-ID")}`;

import { expect, test } from "bun:test";

import { amountsIn, amountsOf, percentagesIn } from "../src/plan-facts";

test.each([
  ["Cuma Rp25.000!", [25_000]],
  ["Rp 25.000,00 per cup.", [25_000]],
  ["25rb aja, dari 30 ribu", [25_000, 30_000]],
  ["Rp20ribuan", [20_000]],
  ["Mulai 1,5 juta atau Rp1.250.000", [1_500_000, 1_250_000]],
  ["25K per porsi", [25_000]],
  ["IDR 25,000", [25_000]],
  ["Dipercaya 10.000 pelanggan", [10_000]],
  ["Promo 12.12, beli 2 gratis 1, 10 kopi, jam 18.30", []],
  ["Diskon 20% buat 3 hari", []],
])("the amounts in %p", (text, amounts) => {
  expect(amountsIn(text)).toEqual(amounts);
});

test("percentages are found in every spelling", () => {
  expect(percentagesIn("Diskon 20%, 30 persen, 12,5 percent, 50 orang")).toEqual([20, 30, 12.5]);
});

test("a product gives its price, the new price and what it saves", () => {
  expect(amountsOf(25_000, null)).toEqual([25_000]);
  expect(amountsOf(25_000, 20)).toEqual([25_000, 20_000, 5_000]);
  expect(amountsOf(null, 20)).toEqual([]);
});

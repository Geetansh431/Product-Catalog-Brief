import { describe, expect, test } from "vitest";
import { formatPrice, formatRating } from "../format.ts";

describe("formatPrice", () => {
  test("formats a normal price in US dollars", () => {
    expect(formatPrice(9.99)).toBe("$9.99");
  });

  test("always shows two decimals", () => {
    expect(formatPrice(10)).toBe("$10.00");
    expect(formatPrice(4.5)).toBe("$4.50");
  });

  test("rounds to the nearest cent", () => {
    expect(formatPrice(9.999)).toBe("$10.00");
    expect(formatPrice(1.234)).toBe("$1.23");
  });

  test("adds thousands separators", () => {
    expect(formatPrice(1299)).toBe("$1,299.00");
  });

  test("formats zero", () => {
    expect(formatPrice(0)).toBe("$0.00");
  });
});

describe("formatRating", () => {
  test("describes the rating out of 5", () => {
    expect(formatRating(4.5)).toBe("Rated 4.5 out of 5");
  });

  test("rounds to one decimal", () => {
    expect(formatRating(2.56)).toBe("Rated 2.6 out of 5");
    expect(formatRating(4.44)).toBe("Rated 4.4 out of 5");
  });

  test("keeps one decimal for whole numbers", () => {
    expect(formatRating(4)).toBe("Rated 4.0 out of 5");
  });

  test("formats zero", () => {
    expect(formatRating(0)).toBe("Rated 0.0 out of 5");
  });
});

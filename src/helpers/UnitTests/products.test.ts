import { describe, expect, test } from "vitest";
import { buildProductsUrl, hasMore, mergeProducts, parseProductsPage } from "../products.ts";
import type { Product } from "../products.ts";

function makeProductData(): Record<string, unknown> {
  return {
    id: 1,
    title: "Essence Mascara Lash Princess",
    price: 9.99,
    rating: 2.56,
    availabilityStatus: "In Stock",
    thumbnail: "https://cdn.dummyjson.com/thumbnail.webp",
  };
}

function makePageData(): Record<string, unknown> {
  return { products: [makeProductData()], total: 194, skip: 0, limit: 12 };
}

describe("buildProductsUrl", () => {
  test("points at the products endpoint", () => {
    const url = new URL(buildProductsUrl(0));

    expect(url.origin).toBe("https://dummyjson.com");
    expect(url.pathname).toBe("/products");
  });

  test("asks for 12 products per page", () => {
    const url = new URL(buildProductsUrl(0));

    expect(url.searchParams.get("limit")).toBe("12");
  });

  test("passes the skip value through", () => {
    expect(new URL(buildProductsUrl(0)).searchParams.get("skip")).toBe("0");
    expect(new URL(buildProductsUrl(12)).searchParams.get("skip")).toBe("12");
    expect(new URL(buildProductsUrl(192)).searchParams.get("skip")).toBe("192");
  });

  test("selects only the fields the card needs", () => {
    const url = new URL(buildProductsUrl(0));

    expect(url.searchParams.get("select")).toBe("title,price,thumbnail,rating,availabilityStatus");
  });
});

describe("parseProductsPage", () => {
  test("returns a typed page for a valid response", () => {
    const page = parseProductsPage(makePageData());

    expect(page.total).toBe(194);
    expect(page.skip).toBe(0);
    expect(page.limit).toBe(12);
    expect(page.products).toEqual([makeProductData()]);
  });

  test("keeps only the fields the card needs", () => {
    const data = makePageData();
    data.products = [{ ...makeProductData(), stock: 99, category: "beauty" }];

    expect(parseProductsPage(data).products).toEqual([makeProductData()]);
  });

  test("accepts an empty products array (past the end of the catalog)", () => {
    const data = { ...makePageData(), products: [], skip: 204 };

    expect(parseProductsPage(data).products).toEqual([]);
  });

  test.each([null, undefined, "text", 42, []])("rejects %j as a response", (value) => {
    expect(() => parseProductsPage(value)).toThrow("Invalid response");
  });

  test("rejects a response without a products array", () => {
    const data = { ...makePageData(), products: "nope" };

    expect(() => parseProductsPage(data)).toThrow("products");
  });

  test.each(["total", "skip", "limit"])("rejects a response where %s is not a number", (key) => {
    const data = { ...makePageData(), [key]: "12" };

    expect(() => parseProductsPage(data)).toThrow(key);
  });

  test("rejects a product with a wrong field type", () => {
    const data = { ...makePageData(), products: [{ ...makeProductData(), price: "9.99" }] };

    expect(() => parseProductsPage(data)).toThrow("Invalid product");
  });

  test("rejects a product with a missing field", () => {
    const { thumbnail: _removed, ...incomplete } = makeProductData();
    const data = { ...makePageData(), products: [incomplete] };

    expect(() => parseProductsPage(data)).toThrow("Invalid product");
  });

  test("rejects a product with an unknown stock status", () => {
    const data = {
      ...makePageData(),
      products: [{ ...makeProductData(), availabilityStatus: "Maybe" }],
    };

    expect(() => parseProductsPage(data)).toThrow("Invalid product");
  });

  test("rejects a product that is not an object", () => {
    const data = { ...makePageData(), products: [null] };

    expect(() => parseProductsPage(data)).toThrow("Invalid product");
  });
});

describe("hasMore", () => {
  test("is true while fewer products are loaded than the total", () => {
    expect(hasMore(0, 194)).toBe(true);
    expect(hasMore(12, 194)).toBe(true);
    expect(hasMore(193, 194)).toBe(true);
  });

  test("is false once every product is loaded", () => {
    expect(hasMore(194, 194)).toBe(false);
  });

  test("is false if more than the total is loaded", () => {
    expect(hasMore(195, 194)).toBe(false);
  });

  test("is false for an empty catalog", () => {
    expect(hasMore(0, 0)).toBe(false);
  });
});

describe("mergeProducts", () => {
  function productWithId(id: number): Product {
    return { ...(makeProductData() as Product), id };
  }

  test("appends new products after the current ones, in order", () => {
    const merged = mergeProducts([productWithId(1), productWithId(2)], [productWithId(3)]);

    expect(merged.map((product) => product.id)).toEqual([1, 2, 3]);
  });

  test("skips products that are already loaded", () => {
    const merged = mergeProducts(
      [productWithId(1), productWithId(2)],
      [productWithId(2), productWithId(3)],
    );

    expect(merged.map((product) => product.id)).toEqual([1, 2, 3]);
  });

  test("returns the current products when nothing is new", () => {
    const merged = mergeProducts([productWithId(1)], [productWithId(1)]);

    expect(merged.map((product) => product.id)).toEqual([1]);
  });

  test("works from an empty list", () => {
    expect(mergeProducts([], [productWithId(1)]).map((product) => product.id)).toEqual([1]);
  });
});

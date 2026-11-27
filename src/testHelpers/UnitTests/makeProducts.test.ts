import { describe, expect, test } from "vitest";
import { makePage, makeProduct } from "../makeProducts.ts";

describe("makeProduct", () => {
  test("builds a product with a title and thumbnail based on its id", () => {
    const product = makeProduct(7);

    expect(product.id).toBe(7);
    expect(product.title).toBe("Product 7");
    expect(product.thumbnail).toContain("7");
  });

  test("lets a test override any field", () => {
    const product = makeProduct(7, { availabilityStatus: "Low Stock", price: 5 });

    expect(product.availabilityStatus).toBe("Low Stock");
    expect(product.price).toBe(5);
    expect(product.id).toBe(7);
  });
});

describe("makePage", () => {
  test("builds a full first page of 12 products with ids 1 to 12", () => {
    const page = makePage(0);

    expect(page.products).toHaveLength(12);
    expect(page.products[0]?.id).toBe(1);
    expect(page.products[11]?.id).toBe(12);
    expect(page).toMatchObject({ total: 194, skip: 0, limit: 12 });
  });

  test("continues the ids on the next page", () => {
    const page = makePage(12);

    expect(page.products[0]?.id).toBe(13);
    expect(page.products[11]?.id).toBe(24);
  });

  test("builds a last page with the 2 remaining products", () => {
    const page = makePage(192);

    expect(page.products.map((product) => product.id)).toEqual([193, 194]);
  });

  test("builds an empty page past the end, like the real API", () => {
    const page = makePage(204);

    expect(page.products).toEqual([]);
    expect(page.total).toBe(194);
  });

  test("uses a custom total", () => {
    expect(makePage(0, 5).products).toHaveLength(5);
    expect(makePage(0, 0).products).toEqual([]);
  });
});

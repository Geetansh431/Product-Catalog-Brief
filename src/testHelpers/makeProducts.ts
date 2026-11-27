import { PAGE_SIZE } from "../helpers/products.ts";
import type { Product, ProductsPage } from "../helpers/products.ts";

// Test-only builders. The real catalog has 194 products.
export const CATALOG_TOTAL = 194;

export function makeProduct(id: number, overrides: Partial<Product> = {}): Product {
  return {
    id,
    title: `Product ${id}`,
    price: 9.99,
    rating: 4.5,
    availabilityStatus: "In Stock",
    thumbnail: `https://cdn.example.com/products/${id}.webp`,
    ...overrides,
  };
}

// One page of the catalog, shaped like the API: ids start at skip + 1,
// the last page is short, and a page past the end is empty.
export function makePage(skip: number, total: number = CATALOG_TOTAL): ProductsPage {
  const count = Math.max(0, Math.min(PAGE_SIZE, total - skip));
  const products = Array.from({ length: count }, (_, index) => makeProduct(skip + index + 1));
  return { products, total, skip, limit: PAGE_SIZE };
}

export type AvailabilityStatus = "In Stock" | "Low Stock" | "Out of Stock";

export type Product = {
  id: number;
  title: string;
  price: number;
  rating: number;
  availabilityStatus: AvailabilityStatus;
  thumbnail: string;
};

export type ProductsPage = {
  products: Product[];
  total: number;
  skip: number;
  limit: number;
};

export const PAGE_SIZE = 12;
export const API_BASE = "https://dummyjson.com";
export const SELECT_FIELDS = "title,price,thumbnail,rating,availabilityStatus";
export const DELAY = "1500";

export function buildProductsUrl(skip: number): string {
  const url = new URL("/products", API_BASE);
  url.searchParams.set("limit", String(PAGE_SIZE));
  url.searchParams.set("skip", String(skip));
  url.searchParams.set("select", SELECT_FIELDS);
  url.searchParams.set("delay", DELAY);
  return url.toString();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAvailabilityStatus(value: unknown): value is AvailabilityStatus {
  return (
    value === "In Stock" || value === "Low Stock" || value === "Out of Stock"
  );
}

function parseProduct(data: unknown): Product {
  if (!isRecord(data)) {
    throw new Error("Invalid product: expected an object");
  }
  const { id, title, price, rating, availabilityStatus, thumbnail } = data;
  if (
    typeof id !== "number" ||
    typeof title !== "string" ||
    typeof price !== "number" ||
    typeof rating !== "number" ||
    typeof thumbnail !== "string" ||
    !isAvailabilityStatus(availabilityStatus)
  ) {
    throw new Error(
      "Invalid product: a field is missing or has the wrong type",
    );
  }
  return { id, title, price, rating, availabilityStatus, thumbnail };
}

export function parseProductsPage(data: unknown): ProductsPage {
  if (!isRecord(data)) {
    throw new Error("Invalid response: expected an object");
  }
  const { products, total, skip, limit } = data;
  if (!Array.isArray(products)) {
    throw new Error("Invalid response: products is not an array");
  }
  if (typeof total !== "number") {
    throw new Error("Invalid response: total is not a number");
  }
  if (typeof skip !== "number") {
    throw new Error("Invalid response: skip is not a number");
  }
  if (typeof limit !== "number") {
    throw new Error("Invalid response: limit is not a number");
  }
  return { products: products.map(parseProduct), total, skip, limit };
}

export function hasMore(loadedCount: number, total: number): boolean {
  return loadedCount < total;
}

export function mergeProducts(
  current: Product[],
  incoming: Product[],
): Product[] {
  const knownIds = new Set(current.map((product) => product.id));
  const fresh = incoming.filter((product) => !knownIds.has(product.id));
  return [...current, ...fresh];
}

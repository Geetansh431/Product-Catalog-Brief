import { useCallback, useEffect, useRef, useState } from "react";
import { buildProductsUrl, hasMore, mergeProducts, parseProductsPage } from "../helpers/products.ts";
import type { Product } from "../helpers/products.ts";

export type ProductsStatus = "loading" | "loadingMore" | "idle" | "done" | "error";

type UseProductsResult = {
  products: Product[];
  total: number;
  status: ProductsStatus;
  error: string | null;
  loadMore: () => void;
  retry: () => void;
};

async function fetchPage(skip: number, signal: AbortSignal) {
  const response = await fetch(buildProductsUrl(skip), { signal });
  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }
  return parseProductsPage(await response.json());
}

function describeError(caught: unknown): string {
  return caught instanceof Error ? caught.message : "Unknown error";
}

export function useProducts(): UseProductsResult {
  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<ProductsStatus>("loading");
  const [error, setError] = useState<string | null>(null);

  // Refs mirror the latest values so loadMore and retry never act on stale state.
  // Checking statusRef is also what stops two requests running at once.
  const productsRef = useRef<Product[]>([]);
  const statusRef = useRef<ProductsStatus>("loading");
  const controllerRef = useRef<AbortController | null>(null);

  const changeStatus = useCallback((next: ProductsStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  // Loads the page that follows the products already loaded (skip = loaded count).
  const loadNextPage = useCallback(async () => {
    const loaded = productsRef.current;
    const controller = new AbortController();
    controllerRef.current = controller;
    changeStatus(loaded.length === 0 ? "loading" : "loadingMore");
    setError(null);

    try {
      const page = await fetchPage(loaded.length, controller.signal);
      if (controller.signal.aborted) {
        return;
      }
      const merged = mergeProducts(loaded, page.products);
      const addedNewProducts = merged.length > loaded.length;
      productsRef.current = merged;
      setProducts(merged);
      setTotal(page.total);
      // No new products means the server has nothing more to give, so stop asking.
      changeStatus(addedNewProducts && hasMore(merged.length, page.total) ? "idle" : "done");
    } catch (caught) {
      if (controller.signal.aborted) {
        return;
      }
      setError(describeError(caught));
      changeStatus("error");
    }
  }, [changeStatus]);

  useEffect(() => {
    void loadNextPage();
    return () => controllerRef.current?.abort();
  }, [loadNextPage]);

  const loadMore = useCallback(() => {
    if (statusRef.current === "idle") {
      void loadNextPage();
    }
  }, [loadNextPage]);

  const retry = useCallback(() => {
    if (statusRef.current === "error") {
      void loadNextPage();
    }
  }, [loadNextPage]);

  return { products, total, status, error, loadMore, retry };
}

import { useInfiniteScroll } from "../hooks/useInfiniteScroll.ts";
import { useProducts } from "../hooks/useProducts.ts";
import type { ProductsStatus } from "../hooks/useProducts.ts";
import { PAGE_SIZE } from "../helpers/products.ts";
import { ProductCard } from "../ProductCard/ProductCard.tsx";
import { ProductCardSkeleton } from "../ProductCardSkeleton/ProductCardSkeleton.tsx";
import "./ProductList.css";

const MORE_SKELETON_COUNT = 4;

function getSkeletonKeys(status: ProductsStatus): string[] {
  if (status === "loading") {
    return makeSkeletonKeys(PAGE_SIZE);
  }
  if (status === "loadingMore") {
    return makeSkeletonKeys(MORE_SKELETON_COUNT);
  }
  return [];
}

function makeSkeletonKeys(count: number): string[] {
  return Array.from(
    { length: count },
    (_, position) => `skeleton-${position + 1}`,
  );
}

// What a screen reader hears when the list changes. Errors are left out on
// purpose: the role="alert" message already announces them.
function getAnnouncement(
  status: ProductsStatus,
  loadedCount: number,
  total: number,
): string {
  if (status === "loading") {
    return "Loading products…";
  }
  if (status === "loadingMore") {
    return "Loading more products…";
  }
  if (status === "idle") {
    return `Loaded ${loadedCount} of ${total} products.`;
  }
  if (status === "done") {
    return loadedCount === 0
      ? "The catalog is empty."
      : `All ${loadedCount} products loaded.`;
  }
  return "";
}

function getEndMessage(count: number): string {
  const noun = count === 1 ? "product" : "products";
  return `You've seen all ${count} ${noun}.`;
}

export function ProductList() {
  const { products, total, status, error, loadMore, retry } = useProducts();
  const isBusy = status === "loading" || status === "loadingMore";
  const sentinelRef = useInfiniteScroll(loadMore, status === "idle");

  return (
    <div className="product-list">
      <output className="visually-hidden">
        {getAnnouncement(status, products.length, total)}
      </output>
      <ul className="product-list__grid" aria-busy={isBusy}>
        {products.map((product) => (
          <li key={product.id}>
            <ProductCard product={product} />
          </li>
        ))}
        {getSkeletonKeys(status).map((key) => (
          <li key={key} aria-hidden="true">
            <ProductCardSkeleton />
          </li>
        ))}
      </ul>
      <div
        ref={sentinelRef}
        className="product-list__sentinel"
        aria-hidden="true"
      />
      {status === "done" && products.length === 0 && (
        <p className="product-list__message">No products found.</p>
      )}
      {status === "done" && products.length > 0 && (
        <p className="product-list__message">
          {getEndMessage(products.length)}
        </p>
      )}
      {status === "idle" && (
        <button
          type="button"
          className="product-list__button"
          onClick={loadMore}
        >
          Load more
        </button>
      )}
      {status === "error" && (
        <div role="alert" className="product-list__error">
          <p>Could not load products: {error}</p>
          <button
            type="button"
            className="product-list__button"
            onClick={retry}
          >
            Retry
          </button>
        </div>
      )}
    </div>
  );
}

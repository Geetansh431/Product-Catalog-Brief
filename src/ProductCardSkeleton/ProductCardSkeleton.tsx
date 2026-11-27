import "./ProductCardSkeleton.css";

// A grey placeholder shaped like a ProductCard, shown while products load.
// It is hidden from screen readers; the list announces loading with text instead.
export function ProductCardSkeleton() {
  return (
    <div className="product-card-skeleton" aria-hidden="true">
      <div className="product-card-skeleton__block product-card-skeleton__image" />
      <div className="product-card-skeleton__block product-card-skeleton__title" />
      <div className="product-card-skeleton__block product-card-skeleton__price" />
      <div className="product-card-skeleton__block product-card-skeleton__rating" />
      <div className="product-card-skeleton__block product-card-skeleton__stock" />
    </div>
  );
}

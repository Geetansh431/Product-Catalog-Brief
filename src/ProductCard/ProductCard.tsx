import { formatPrice, formatRating } from "../helpers/format.ts";
import type { AvailabilityStatus, Product } from "../helpers/products.ts";
import "./ProductCard.css";

type ProductCardProps = {
  product: Product;
};

const STOCK_CLASS: Record<AvailabilityStatus, string> = {
  "In Stock": "product-card__stock--in-stock",
  "Low Stock": "product-card__stock--low-stock",
  "Out of Stock": "product-card__stock--out-of-stock",
};

export function ProductCard({ product }: ProductCardProps) {
  const stockClass = `product-card__stock ${STOCK_CLASS[product.availabilityStatus]}`;

  return (
    <article className="product-card">
      <img
        className="product-card__image"
        src={product.thumbnail}
        alt={product.title}
        width={300}
        height={300}
        loading="lazy"
      />
      <h2 className="product-card__title">{product.title}</h2>
      <p className="product-card__price">{formatPrice(product.price)}</p>
      <p className="product-card__rating">{formatRating(product.rating)}</p>
      <p className={stockClass}>{product.availabilityStatus}</p>
    </article>
  );
}

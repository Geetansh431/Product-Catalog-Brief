const priceFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export function formatPrice(price: number): string {
  return priceFormatter.format(price);
}

export function formatRating(rating: number): string {
  return `Rated ${rating.toFixed(1)} out of 5`;
}

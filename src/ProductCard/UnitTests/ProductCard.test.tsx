import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import type { Product } from "../../helpers/products.ts";
import { ProductCard } from "../ProductCard.tsx";

function makeProduct(): Product {
  return {
    id: 1,
    title: "Essence Mascara Lash Princess",
    price: 9.99,
    rating: 4.5,
    availabilityStatus: "In Stock",
    thumbnail: "https://cdn.dummyjson.com/thumbnail.webp",
  };
}

test("shows the product image with the title as its alt text", () => {
  render(<ProductCard product={makeProduct()} />);

  const image = screen.getByRole("img", { name: "Essence Mascara Lash Princess" });
  expect(image).toHaveAttribute("src", "https://cdn.dummyjson.com/thumbnail.webp");
});

test("shows the title as a heading", () => {
  render(<ProductCard product={makeProduct()} />);

  expect(
    screen.getByRole("heading", { name: "Essence Mascara Lash Princess" }),
  ).toBeInTheDocument();
});

test("shows the price in dollars", () => {
  render(<ProductCard product={makeProduct()} />);

  expect(screen.getByText("$9.99")).toBeInTheDocument();
});

test("shows the rating as text", () => {
  render(<ProductCard product={makeProduct()} />);

  expect(screen.getByText("Rated 4.5 out of 5")).toBeInTheDocument();
});

test.each(["In Stock", "Low Stock", "Out of Stock"] as const)(
  "shows the stock status as text: %s",
  (status) => {
    render(<ProductCard product={{ ...makeProduct(), availabilityStatus: status }} />);

    expect(screen.getByText(status)).toBeInTheDocument();
  },
);

test("shows only the status of its own product", () => {
  render(<ProductCard product={{ ...makeProduct(), availabilityStatus: "Low Stock" }} />);

  expect(screen.queryByText("In Stock")).not.toBeInTheDocument();
  expect(screen.queryByText("Out of Stock")).not.toBeInTheDocument();
});

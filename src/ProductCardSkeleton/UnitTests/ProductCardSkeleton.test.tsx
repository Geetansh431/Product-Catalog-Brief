import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { ProductCardSkeleton } from "../ProductCardSkeleton.tsx";

test("is hidden from screen readers", () => {
  const { container } = render(<ProductCardSkeleton />);

  expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
});

test("is not exposed as a product", () => {
  render(<ProductCardSkeleton />);

  expect(screen.queryByRole("article")).not.toBeInTheDocument();
  expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
});

test("has no text for a screen reader to read", () => {
  const { container } = render(<ProductCardSkeleton />);

  expect(container).toHaveTextContent("");
});

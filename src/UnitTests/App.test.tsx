import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "../App.tsx";

beforeEach(() => {
  // The network is the only thing mocked: a request that never answers.
  vi.stubGlobal("fetch", vi.fn().mockReturnValue(new Promise(() => {})));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test("shows the app heading and starts loading the catalog", () => {
  render(<App />);

  expect(screen.getByRole("heading", { level: 1, name: "Product Catalog" })).toBeInTheDocument();
  expect(screen.getByRole("main")).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Loading products…");
});

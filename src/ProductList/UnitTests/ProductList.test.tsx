import { act, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { makePage, makeProduct } from "../../testHelpers/makeProducts.ts";
import {
  countActiveObservers,
  getObserverRootMargins,
  installMockIntersectionObserver,
  triggerIntersection,
} from "../../testHelpers/mockIntersectionObserver.ts";
import { ProductList } from "../ProductList.tsx";

const fetchMock = vi.fn();

function respondWith(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200 });
}

function respondWithStatus(status: number): Response {
  return new Response("", { status });
}

function skipOf(input: unknown): number {
  return Number(new URL(String(input)).searchParams.get("skip"));
}

function requestedSkips(): number[] {
  return fetchMock.mock.calls.map((call) => skipOf(call[0]));
}

// Behaves like the real API: answers each request with the page for its skip value.
function serveCatalog(total?: number) {
  fetchMock.mockImplementation((input: unknown) =>
    Promise.resolve(respondWith(makePage(skipOf(input), total))),
  );
}

// The AbortSignal that the nth fetch call was given.
function signalOfRequest(index: number): AbortSignal {
  const init: unknown = fetchMock.mock.calls[index]?.[1];
  if (init instanceof Object && "signal" in init && init.signal instanceof AbortSignal) {
    return init.signal;
  }
  throw new Error(`Request ${index} was sent without an AbortSignal`);
}

async function showLoadedList() {
  render(<ProductList />);
  await screen.findAllByRole("article");
}

function scrollToBottom() {
  act(() => {
    triggerIntersection();
  });
}

function loadMoreButton() {
  return screen.queryByRole("button", { name: "Load more" });
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  installMockIntersectionObserver();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("first page", () => {
  test("requests the first page of 12 products", async () => {
    serveCatalog();

    await showLoadedList();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const url = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(url.pathname).toBe("/products");
    expect(url.searchParams.get("skip")).toBe("0");
    expect(url.searchParams.get("limit")).toBe("12");
  });

  test("shows a card for each product on the first page", async () => {
    serveCatalog();

    render(<ProductList />);

    expect(await screen.findAllByRole("article")).toHaveLength(12);
    expect(screen.getByRole("heading", { name: "Product 1" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Product 12" })).toBeInTheDocument();
  });
});

describe("loading more", () => {
  test("loads the next 12 products after the ones already shown", async () => {
    const user = userEvent.setup();
    serveCatalog();
    await showLoadedList();

    await user.click(screen.getByRole("button", { name: "Load more" }));

    expect(await screen.findByRole("heading", { name: "Product 24" })).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(24);
    expect(requestedSkips()).toEqual([0, 12]);
  });

  test("does not show a product twice if the server repeats one", async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(respondWith(makePage(0)));
    const overlappingPage = { ...makePage(12), products: [makeProduct(12), makeProduct(13)] };
    fetchMock.mockResolvedValueOnce(respondWith(overlappingPage));
    await showLoadedList();

    await user.click(screen.getByRole("button", { name: "Load more" }));

    expect(await screen.findByRole("heading", { name: "Product 13" })).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { name: "Product 12" })).toHaveLength(1);
    expect(screen.getAllByRole("article")).toHaveLength(13);
  });

  test("sends only one request while a page is loading", async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(respondWith(makePage(0)));
    fetchMock.mockReturnValueOnce(new Promise(() => {}));
    await showLoadedList();

    await user.click(screen.getByRole("button", { name: "Load more" }));

    expect(loadMoreButton()).not.toBeInTheDocument();
    expect(requestedSkips()).toEqual([0, 12]);
  });
});

describe("reaching the end", () => {
  test("loads all 194 products and then stops asking for more", async () => {
    const user = userEvent.setup();
    serveCatalog();
    await showLoadedList();

    while (loadMoreButton()) {
      await user.click(screen.getByRole("button", { name: "Load more" }));
      await screen.findAllByRole("article");
    }

    expect(await screen.findByRole("heading", { name: "Product 194" })).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(194);
    expect(fetchMock).toHaveBeenCalledTimes(17);
    expect(requestedSkips().at(-1)).toBe(192);
    expect(loadMoreButton()).not.toBeInTheDocument();
  });

  test("offers no Load more when everything fits on the first page", async () => {
    serveCatalog(5);

    await showLoadedList();

    expect(screen.getAllByRole("article")).toHaveLength(5);
    expect(loadMoreButton()).not.toBeInTheDocument();
  });

  test("shows the empty state, not an error, for an empty catalog", async () => {
    serveCatalog(0);

    render(<ProductList />);

    expect(await screen.findByText("No products found.")).toBeInTheDocument();
    expect(screen.queryAllByRole("article")).toHaveLength(0);
    expect(loadMoreButton()).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByText(/You've seen all/)).not.toBeInTheDocument();
  });

  test("stops asking when the server returns an empty page before the total is reached", async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(respondWith(makePage(0)));
    fetchMock.mockResolvedValueOnce(respondWith({ ...makePage(12), products: [] }));
    await showLoadedList();

    await user.click(screen.getByRole("button", { name: "Load more" }));

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(await screen.findAllByRole("article")).toHaveLength(12);
    expect(loadMoreButton()).not.toBeInTheDocument();
  });
});

describe("errors", () => {
  test("shows an error and a Retry button when the first page fails with a 500", async () => {
    fetchMock.mockResolvedValueOnce(respondWithStatus(500));

    render(<ProductList />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Request failed with status 500");
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(screen.queryAllByRole("article")).toHaveLength(0);
    expect(loadMoreButton()).not.toBeInTheDocument();
  });

  test("shows an error when the network fails", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));

    render(<ProductList />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Failed to fetch");
  });

  test("shows an error when the response has the wrong shape", async () => {
    fetchMock.mockResolvedValueOnce(respondWith({ unexpected: true }));

    render(<ProductList />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid response");
  });

  test("Retry reloads the first page after it failed", async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(respondWithStatus(500));
    fetchMock.mockResolvedValueOnce(respondWith(makePage(0)));
    render(<ProductList />);

    await user.click(await screen.findByRole("button", { name: "Retry" }));

    expect(await screen.findAllByRole("article")).toHaveLength(12);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(requestedSkips()).toEqual([0, 0]);
  });

  test("keeps the loaded products when a later page fails", async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(respondWith(makePage(0)));
    fetchMock.mockResolvedValueOnce(respondWithStatus(500));
    await showLoadedList();

    await user.click(screen.getByRole("button", { name: "Load more" }));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(12);
    expect(loadMoreButton()).not.toBeInTheDocument();
  });

  test("Retry asks for the same page that failed and appends it", async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(respondWith(makePage(0)));
    fetchMock.mockResolvedValueOnce(respondWithStatus(500));
    fetchMock.mockResolvedValueOnce(respondWith(makePage(12)));
    await showLoadedList();
    await user.click(screen.getByRole("button", { name: "Load more" }));

    await user.click(await screen.findByRole("button", { name: "Retry" }));

    expect(await screen.findByRole("heading", { name: "Product 24" })).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(24);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(requestedSkips()).toEqual([0, 12, 12]);
  });
});

describe("cleanup", () => {
  test("cancels the request when the list is removed from the page", () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    const { unmount } = render(<ProductList />);
    const signal = signalOfRequest(0);
    expect(signal.aborted).toBe(false);

    unmount();

    expect(signal.aborted).toBe(true);
  });

  test("under StrictMode the first request is cancelled and a late answer to it is ignored", async () => {
    let answerFirstRequest: (response: Response) => void = () => {};
    fetchMock.mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        answerFirstRequest = resolve;
      }),
    );
    fetchMock.mockResolvedValueOnce(respondWith(makePage(0)));

    render(
      <StrictMode>
        <ProductList />
      </StrictMode>,
    );
    expect(await screen.findAllByRole("article")).toHaveLength(12);
    expect(signalOfRequest(0).aborted).toBe(true);
    expect(signalOfRequest(1).aborted).toBe(false);

    await act(async () => {
      answerFirstRequest(respondWith(makePage(12)));
    });

    expect(screen.getAllByRole("article")).toHaveLength(12);
    expect(screen.queryByRole("heading", { name: "Product 13" })).not.toBeInTheDocument();
  });

  test("under StrictMode the cancelled request does not show an error", async () => {
    let failFirstRequest: (reason: Error) => void = () => {};
    fetchMock.mockReturnValueOnce(
      new Promise<Response>((_resolve, reject) => {
        failFirstRequest = reject;
      }),
    );
    fetchMock.mockResolvedValueOnce(respondWith(makePage(0)));

    render(
      <StrictMode>
        <ProductList />
      </StrictMode>,
    );
    await screen.findAllByRole("article");

    await act(async () => {
      failFirstRequest(new DOMException("The operation was aborted.", "AbortError"));
    });

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(12);
  });
});

describe("scrolling to the bottom", () => {
  test("loads the next page when the bottom of the list comes into view", async () => {
    serveCatalog();
    await showLoadedList();

    scrollToBottom();

    expect(await screen.findByRole("heading", { name: "Product 24" })).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(24);
    expect(requestedSkips()).toEqual([0, 12]);
  });

  test("keeps loading page after page as the user keeps scrolling", async () => {
    serveCatalog();
    await showLoadedList();

    scrollToBottom();
    await screen.findByRole("heading", { name: "Product 24" });
    scrollToBottom();

    expect(await screen.findByRole("heading", { name: "Product 36" })).toBeInTheDocument();
    expect(requestedSkips()).toEqual([0, 12, 24]);
  });

  test("sends one request even if the bottom is reported twice in a row", async () => {
    fetchMock.mockResolvedValueOnce(respondWith(makePage(0)));
    fetchMock.mockReturnValueOnce(new Promise(() => {}));
    await showLoadedList();

    // Both reports land before React re-renders, like a fast double notification.
    act(() => {
      triggerIntersection();
      triggerIntersection();
    });

    expect(requestedSkips()).toEqual([0, 12]);
  });

  test("does nothing when the list is not near the bottom", async () => {
    serveCatalog();
    await showLoadedList();

    act(() => {
      triggerIntersection(false);
    });

    expect(requestedSkips()).toEqual([0]);
  });

  test("starts watching the bottom early, 300px before it is reached", async () => {
    serveCatalog();
    await showLoadedList();

    expect(getObserverRootMargins()).toEqual(["300px"]);
  });

  test("does not watch the bottom while the first page is loading", () => {
    fetchMock.mockReturnValueOnce(new Promise(() => {}));

    render(<ProductList />);
    scrollToBottom();

    expect(countActiveObservers()).toBe(0);
    expect(requestedSkips()).toEqual([0]);
  });

  test("stops watching the bottom once every product is loaded", async () => {
    serveCatalog(5);
    await showLoadedList();

    scrollToBottom();

    expect(countActiveObservers()).toBe(0);
    expect(requestedSkips()).toEqual([0]);
  });

  test("does not load more while an error is showing", async () => {
    fetchMock.mockResolvedValueOnce(respondWith(makePage(0)));
    fetchMock.mockResolvedValueOnce(respondWithStatus(500));
    await showLoadedList();
    scrollToBottom();
    await screen.findByRole("alert");

    scrollToBottom();

    expect(requestedSkips()).toEqual([0, 12]);
  });

  test("stops watching when the list is removed from the page", async () => {
    serveCatalog();
    const { unmount } = render(<ProductList />);
    await screen.findAllByRole("article");
    expect(countActiveObservers()).toBe(1);

    unmount();

    expect(countActiveObservers()).toBe(0);
  });
});

// Skeletons are hidden from screen readers, so they are only found with hidden: true.
function countSkeletons(): number {
  const allItems = screen.queryAllByRole("listitem", { hidden: true }).length;
  const visibleItems = screen.queryAllByRole("listitem").length;
  return allItems - visibleItems;
}

describe("loading skeletons", () => {
  test("shows 12 skeletons and a loading message while the first page loads", () => {
    fetchMock.mockReturnValueOnce(new Promise(() => {}));

    render(<ProductList />);

    expect(countSkeletons()).toBe(12);
    expect(screen.getByRole("status")).toHaveTextContent("Loading products…");
    expect(screen.queryAllByRole("article")).toHaveLength(0);
  });

  test("hides the skeletons from screen readers", () => {
    fetchMock.mockReturnValueOnce(new Promise(() => {}));

    render(<ProductList />);

    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  test("replaces the skeletons with the products when the first page arrives", async () => {
    serveCatalog();

    render(<ProductList />);
    await screen.findAllByRole("article");

    expect(countSkeletons()).toBe(0);
    expect(screen.getAllByRole("article")).toHaveLength(12);
  });

  test("shows 4 skeletons after the products while the next page loads", async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(respondWith(makePage(0)));
    fetchMock.mockReturnValueOnce(new Promise(() => {}));
    await showLoadedList();

    await user.click(screen.getByRole("button", { name: "Load more" }));

    expect(countSkeletons()).toBe(4);
    expect(screen.getAllByRole("article")).toHaveLength(12);
    expect(screen.getByRole("status")).toHaveTextContent("Loading more products…");
  });

  test("removes the skeletons when the next page arrives", async () => {
    const user = userEvent.setup();
    serveCatalog();
    await showLoadedList();

    await user.click(screen.getByRole("button", { name: "Load more" }));
    await screen.findByRole("heading", { name: "Product 24" });

    expect(countSkeletons()).toBe(0);
  });

  test("removes the skeletons and shows the error when the first page fails", async () => {
    fetchMock.mockResolvedValueOnce(respondWithStatus(500));

    render(<ProductList />);
    await screen.findByRole("alert");

    expect(countSkeletons()).toBe(0);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  test("removes the skeletons and keeps the products when a later page fails", async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(respondWith(makePage(0)));
    fetchMock.mockResolvedValueOnce(respondWithStatus(500));
    await showLoadedList();

    await user.click(screen.getByRole("button", { name: "Load more" }));
    await screen.findByRole("alert");

    expect(countSkeletons()).toBe(0);
    expect(screen.getAllByRole("article")).toHaveLength(12);
  });

  test("shows skeletons again while a retry is loading", async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(respondWithStatus(500));
    fetchMock.mockReturnValueOnce(new Promise(() => {}));
    render(<ProductList />);

    await user.click(await screen.findByRole("button", { name: "Retry" }));

    expect(countSkeletons()).toBe(12);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("end of the list message", () => {
  test("tells the user they have seen all 194 products after the last page", async () => {
    const user = userEvent.setup();
    serveCatalog();
    await showLoadedList();

    while (loadMoreButton()) {
      await user.click(screen.getByRole("button", { name: "Load more" }));
      await screen.findAllByRole("article");
    }

    expect(await screen.findByText("You've seen all 194 products.")).toBeInTheDocument();
  });

  test("is shown right away when everything fits on the first page", async () => {
    serveCatalog(5);

    await showLoadedList();

    expect(screen.getByText("You've seen all 5 products.")).toBeInTheDocument();
  });

  test("says product, not products, for a single product", async () => {
    serveCatalog(1);

    await showLoadedList();

    expect(screen.getByText("You've seen all 1 product.")).toBeInTheDocument();
  });

  test("is not shown while more products can still be loaded", async () => {
    serveCatalog();

    await showLoadedList();

    expect(screen.queryByText(/You've seen all/)).not.toBeInTheDocument();
    expect(screen.queryByText("No products found.")).not.toBeInTheDocument();
  });

  test("is not shown while a page is loading", () => {
    fetchMock.mockReturnValueOnce(new Promise(() => {}));

    render(<ProductList />);

    expect(screen.queryByText(/You've seen all/)).not.toBeInTheDocument();
    expect(screen.queryByText("No products found.")).not.toBeInTheDocument();
  });

  test("is not shown, and neither is the empty state, when loading fails", async () => {
    fetchMock.mockResolvedValueOnce(respondWithStatus(500));

    render(<ProductList />);
    await screen.findByRole("alert");

    expect(screen.queryByText(/You've seen all/)).not.toBeInTheDocument();
    expect(screen.queryByText("No products found.")).not.toBeInTheDocument();
  });

  test("counts the products actually shown if the server stops early", async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(respondWith(makePage(0)));
    fetchMock.mockResolvedValueOnce(respondWith({ ...makePage(12), products: [] }));
    await showLoadedList();

    await user.click(screen.getByRole("button", { name: "Load more" }));

    expect(await screen.findByText("You've seen all 12 products.")).toBeInTheDocument();
  });
});

describe("announcements for screen readers", () => {
  test("announces how many products are loaded after the first page", async () => {
    serveCatalog();

    await showLoadedList();

    expect(screen.getByRole("status")).toHaveTextContent("Loaded 12 of 194 products.");
  });

  test("announces the new count after each further page", async () => {
    const user = userEvent.setup();
    serveCatalog();
    await showLoadedList();

    await user.click(screen.getByRole("button", { name: "Load more" }));

    await vi.waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Loaded 24 of 194 products."),
    );
  });

  test("announces when every product is loaded", async () => {
    const user = userEvent.setup();
    serveCatalog(14);
    await showLoadedList();

    await user.click(screen.getByRole("button", { name: "Load more" }));

    await vi.waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("All 14 products loaded."),
    );
  });

  test("announces an empty catalog", async () => {
    serveCatalog(0);

    render(<ProductList />);

    await vi.waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("The catalog is empty."),
    );
  });

  test("leaves the error to the alert instead of announcing it twice", async () => {
    fetchMock.mockResolvedValueOnce(respondWithStatus(500));

    render(<ProductList />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Request failed with status 500");
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  test("announces the loaded count after a successful retry", async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(respondWithStatus(500));
    fetchMock.mockResolvedValueOnce(respondWith(makePage(0)));
    render(<ProductList />);

    await user.click(await screen.findByRole("button", { name: "Retry" }));

    await vi.waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Loaded 12 of 194 products."),
    );
  });

  test("marks the list as busy while the first page loads", () => {
    fetchMock.mockReturnValueOnce(new Promise(() => {}));

    render(<ProductList />);

    expect(screen.getByRole("list")).toHaveAttribute("aria-busy", "true");
  });

  test("marks the list as busy while the next page loads", async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(respondWith(makePage(0)));
    fetchMock.mockReturnValueOnce(new Promise(() => {}));
    await showLoadedList();

    await user.click(screen.getByRole("button", { name: "Load more" }));

    expect(screen.getByRole("list")).toHaveAttribute("aria-busy", "true");
  });

  test("marks the list as not busy once loading has finished", async () => {
    serveCatalog();

    await showLoadedList();

    expect(screen.getByRole("list")).toHaveAttribute("aria-busy", "false");
  });

  test("marks the list as not busy after an error", async () => {
    fetchMock.mockResolvedValueOnce(respondWithStatus(500));

    render(<ProductList />);
    await screen.findByRole("alert");

    expect(screen.getByRole("list")).toHaveAttribute("aria-busy", "false");
  });
});

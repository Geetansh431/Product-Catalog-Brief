import { vi } from "vitest";

// jsdom has no IntersectionObserver. This stub lets a test decide when the
// observed element scrolls into view.
class MockIntersectionObserver implements IntersectionObserver {
  static instances: MockIntersectionObserver[] = [];

  readonly root = null;
  readonly rootMargin: string;
  readonly scrollMargin = "0px";
  readonly thresholds: readonly number[] = [0];
  isObserving = false;
  private readonly callback: IntersectionObserverCallback;

  constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
    this.callback = callback;
    this.rootMargin = options?.rootMargin ?? "0px";
    MockIntersectionObserver.instances.push(this);
  }

  observe(): void {
    this.isObserving = true;
  }

  unobserve(): void {
    this.isObserving = false;
  }

  disconnect(): void {
    this.isObserving = false;
  }

  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }

  report(isIntersecting: boolean): void {
    // The code under test only reads isIntersecting.
    const entry = { isIntersecting } as IntersectionObserverEntry;
    this.callback([entry], this);
  }
}

export function installMockIntersectionObserver(): void {
  MockIntersectionObserver.instances = [];
  vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
}

function observingInstances(): MockIntersectionObserver[] {
  return MockIntersectionObserver.instances.filter((instance) => instance.isObserving);
}

// Tell every observer that is currently watching an element whether it is in view.
export function triggerIntersection(isIntersecting: boolean = true): void {
  for (const instance of observingInstances()) {
    instance.report(isIntersecting);
  }
}

export function countActiveObservers(): number {
  return observingInstances().length;
}

export function getObserverRootMargins(): string[] {
  return observingInstances().map((instance) => instance.rootMargin);
}

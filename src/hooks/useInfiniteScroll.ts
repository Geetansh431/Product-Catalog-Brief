import { useEffect, useRef } from "react";

// Start loading a little before the user reaches the very bottom.
const ROOT_MARGIN = "300px";

// Calls onReach when the returned ref's element scrolls into view.
// While enabled is false nothing is observed. When it turns true again a new
// observer is created, which reports right away if the element is still in view.
export function useInfiniteScroll(onReach: () => void, enabled: boolean) {
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!enabled || sentinel === null) {
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          onReach();
        }
      },
      { rootMargin: ROOT_MARGIN },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [enabled, onReach]);

  return sentinelRef;
}

// Small shared hooks.
import { useSyncExternalStore } from "react";

// True while a CSS media query matches. Follows changes while the app is open.
export function useMedia(query) {
  return useSyncExternalStore(
    (notify) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", notify);
      return () => list.removeEventListener("change", notify);
    },
    () => window.matchMedia(query).matches,
  );
}

export const useReducedMotion = () => useMedia("(prefers-reduced-motion: reduce)");

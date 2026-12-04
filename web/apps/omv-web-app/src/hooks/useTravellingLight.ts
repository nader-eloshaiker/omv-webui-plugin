// SPDX-License-Identifier: GPL-3.0-or-later
// The one travelling light of an outcome picture (rethink 7.4, "It is live"): when what the form made
// is ready, a short light runs once along the path from the start to the end. It answers the change of
// state and never repeats. Under reduced motion there is no light: the finished picture says it.
// Animated through the element's own animation API, which the Content Security Policy allows (UI-1).
import { useEffect, useRef } from "react";

export function useTravellingLight(go: boolean) {
  const ref = useRef<SVGPathElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!go || !node || typeof node.animate !== "function") {
      return;
    }
    const reduced =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ===
        true || node.closest("[data-motion='reduced']") !== null;
    if (reduced) {
      return;
    }
    const glide =
      Number.parseFloat(
        getComputedStyle(node).getPropertyValue("--duration-glide"),
      ) || 640;
    const animation = node.animate(
      [
        { strokeDashoffset: 0.14, opacity: 1 },
        { strokeDashoffset: -0.9, opacity: 1, offset: 0.92 },
        { strokeDashoffset: -1, opacity: 0 },
      ],
      { duration: glide, easing: "cubic-bezier(0.2, 0, 0, 1)" },
    );
    // Cancelling rejects `finished`; nothing waits on it.
    animation.finished.catch(() => undefined);
    return () => {
      animation.cancel();
    };
  }, [go]);
  return ref;
}

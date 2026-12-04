// SPDX-License-Identifier: GPL-3.0-or-later
import * as React from "react";

/**
 * Whether the form's own width holds the questions and the outcome rail side by side (rethink 3.1).
 * Measured on the layout, not the window, so the side navigation is taken into account: 900px of
 * layout is about a 1024px window with the navigation beside it. Pass the same ref to `FormLayout`.
 * Wide until measured, which is what a desktop's first frame shows.
 */
function useFormLayoutWide(
  ref: React.RefObject<HTMLElement | null>,
  minWidth = 900,
): boolean {
  const [wide, setWide] = React.useState(true);
  React.useLayoutEffect(() => {
    const node = ref.current;
    if (!node || typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        setWide(entry.contentRect.width >= minWidth);
      }
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
    };
  }, [ref, minWidth]);
  return wide;
}

export { useFormLayoutWide };

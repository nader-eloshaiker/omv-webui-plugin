// SPDX-License-Identifier: GPL-3.0-or-later
// Whether a table is wider than its scrolling frame now, so that it scrolls sideways: followed as the
// window, the frame or the rows change size. A table that keeps its first column in view pins it only
// then (css-ui-style src/rows.css, `data-row-pin`), so a table that fits keeps the usual row hover.
// False before the first measure and where there is no ResizeObserver (a test DOM).
import { useEffect, useState, type RefObject } from "react";

/** More than a pixel wider: sub-pixel rounding alone does not make a table scroll. */
export function widerThan(table: number, frame: number): boolean {
  return table - frame > 1;
}

export function useWiderThanFrame(
  table: RefObject<HTMLTableElement | null>,
): boolean {
  const [wider, setWider] = useState(false);
  useEffect(() => {
    const node = table.current;
    const frame = node?.closest<HTMLElement>('[data-slot="table-frame"]');
    if (
      node === null ||
      node === undefined ||
      frame === null ||
      frame === undefined ||
      typeof ResizeObserver !== "function"
    ) {
      return undefined;
    }
    const measure = () => {
      setWider(
        widerThan(node.getBoundingClientRect().width, frame.clientWidth),
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    observer.observe(frame);
    return () => {
      observer.disconnect();
    };
  }, [table]);
  return wider;
}

// SPDX-License-Identifier: GPL-3.0-or-later
// The keys of a group of quick filters (QuickFilters.tsx): one tab stop, the arrows move and choose.

/** The filter an arrow, Home or End key moves to; null for any other key. */
export function filterKeyTarget(
  key: string,
  index: number,
  count: number,
  rtl: boolean,
): number | null {
  const next = rtl ? "ArrowLeft" : "ArrowRight";
  const previous = rtl ? "ArrowRight" : "ArrowLeft";
  switch (key) {
    case next:
    case "ArrowDown":
      return (index + 1) % count;
    case previous:
    case "ArrowUp":
      return (index - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}

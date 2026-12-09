// SPDX-License-Identifier: GPL-3.0-or-later
// The classes and the check the people picker's and the switch picker's rows share. Internal to the
// library.
import type * as React from "react";
import { cn } from "../../utils";

function hasContent(node: React.ReactNode) {
  return node !== undefined && node !== null && node !== false;
}

/**
 * The row: one per item, a hairline between rows, the control edge on a changed one. A row whose name
 * is a link opens it from anywhere on the row (`RowLink`; css-ui-style src/rows.css): it stands on the
 * page ground, so the fill is muted-strong and reaches past the row's edges, and the row keeps room
 * for the chevron at its end. The li carries `data-row`.
 */
function pickerRowClass(changed: boolean) {
  return cn(
    "relative grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-t border-border py-2 first:border-t-0",
    "[--row-bleed:--spacing(2.5)] [--row-chevron-end:0px] [--row-fill-pressed:var(--theme-row-pressed)] [--row-fill:var(--theme-muted-strong)] [--row-radius:var(--radius-sm)] has-[[data-slot=row-link]]:pe-6",
    // Narrow: the control moves under the name at the row's full width.
    "@max-[32.5rem]:grid-cols-[2rem_minmax(0,1fr)]",
    // The changed mark: the row's leading edge in the control ink, beside the word "Changed".
    changed &&
      "before:absolute before:inset-y-0 before:-start-3 before:w-1 before:bg-input",
  );
}

/** The list round the rows: a hairline above and below, a container for the narrow layout. */
const PICKER_LIST_CLASS =
  "@container m-0 flex list-none flex-col border-y border-border p-0 data-invalid:border-critical-stroke";

export { hasContent, PICKER_LIST_CLASS, pickerRowClass };

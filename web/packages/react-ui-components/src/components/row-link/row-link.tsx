// SPDX-License-Identifier: GPL-3.0-or-later
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { ChevronRight } from "lucide-react";
import type * as React from "react";
import { cn } from "../../utils";

// Rows that open something (owner, 2026-12-07): the whole row is one target and only the row answers
// the pointer. The motion, the overlay and the focus ring are CSS in css-ui-style src/rows.css, keyed
// on `data-row`, `data-slot="row-link"`, `data-part="row-chevron"` and `data-slot="row-control"`.

/**
 * The sign at rest that a row opens: lucide's chevron at the row's inline end, in the secondary ink.
 * On hover it slides 4px toward the end and takes the body ink. `RowLink` draws it; use it alone only
 * inside a link that an API builds for you (`AccessGrid`'s `nameLink`).
 */
function RowChevron({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      aria-hidden="true"
      data-part="row-chevron"
      className={cn("[&>svg]:size-4", className)}
      {...props}
    >
      <ChevronRight strokeWidth={2} />
    </span>
  );
}

interface RowLinkProps extends useRender.ComponentProps<"a"> {
  /**
   * `shown` (the default): the chevron at the row's end, the sign that the row opens. `none` where
   * the row already draws one of its own.
   */
  chevron?: "shown" | "none";
}

/**
 * The row's main link, stretched over its whole row: a real `<a>`, so middle-click, a modified click
 * and its accessible name all work, while pointing anywhere on the row lights the row and pressing it
 * opens the link. It reads as the row's title (body ink, medium weight, no underline) and shows no
 * hover of its own.
 *
 * Put it in a `TableRow`, a `ListRow` or a row of the pickers: each marks itself with `data-row`, so
 * the row turns `relative` and takes the hover fill. Nothing between the row and the link may be
 * positioned. Any other control in the row goes in a `RowControl`, so it stays pressable above the
 * link. One `RowLink` per row. With the router: `<RowLink render={<Link to="/storage/disks/$disk"
 * params={{ disk }} />}>sda</RowLink>`.
 */
function RowLink({
  render,
  chevron = "shown",
  className,
  children,
  ...props
}: RowLinkProps) {
  return useRender({
    defaultTagName: "a",
    render,
    props: mergeProps<"a">(
      {
        className: cn(
          "rounded-sm font-medium text-foreground no-underline [overflow-wrap:anywhere]",
          className,
        ),
        children: (
          <>
            {children}
            {chevron === "shown" ? <RowChevron /> : null}
          </>
        ),
      },
      props,
      { "data-slot": "row-link" } as React.ComponentProps<"a">,
    ),
  });
}

/**
 * A control inside a row that opens something (a switch, a segmented choice, a button, a second
 * link): it stands above the row's link, so pressing it does its own job and does not open the row.
 * `render` makes the control itself the wrapper.
 */
function RowControl({ render, ...props }: useRender.ComponentProps<"div">) {
  return useRender({
    defaultTagName: "div",
    render,
    props: mergeProps<"div">(props, {
      "data-slot": "row-control",
    } as React.ComponentProps<"div">),
  });
}

/** A list of rows: a hairline between rows and above and below the list, a container for narrow layouts. */
function List({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      data-slot="list"
      className={cn(
        "@container m-0 flex list-none flex-col border-y border-border p-0",
        className,
      )}
      {...props}
    />
  );
}

/*
 * The fill and its press, by the ground the row stands on (foundation 3.1): on the page ground the
 * hover is muted-strong and the press the row-pressed step; on a card they are row-hover and
 * row-pressed, as a table's rows (foundation 7.2: a clear step off the card; muted is 1.07:1 off it,
 * too faint to see). The fill reaches 10px past the row's inline edges with a small radius on the
 * page, so it stands clear of the icon and the words (owner, 2026-12-07: hover fills had no padding);
 * on a card the row's own inline padding gives that room.
 */
const listRowVariants = cva(
  "flex min-w-0 items-center gap-x-3 border-t border-border py-row first:border-t-0 [--row-chevron-end:0px] has-[[data-slot=row-link]]:pe-6",
  {
    variants: {
      ground: {
        page: "[--row-bleed:--spacing(2.5)] [--row-fill-pressed:var(--theme-row-pressed)] [--row-fill:var(--theme-muted-strong)] [--row-radius:var(--radius-sm)]",
        surface:
          "px-cell-x [--row-fill-pressed:var(--theme-row-pressed)] [--row-fill:var(--theme-row-hover)] has-[[data-slot=row-link]]:pe-[calc(var(--density-cell-x)+1.5rem)] [--row-chevron-end:var(--density-cell-x)]",
      },
    },
    defaultVariants: { ground: "page" },
  },
);

interface ListRowProps
  extends React.ComponentProps<"li">, VariantProps<typeof listRowVariants> {}

/**
 * One row of a `List`. With a `RowLink` in it the whole row opens the link, fills on hover and shows
 * the chevron at its end; without one it has no hover at all. Lead with a `RowIcon`, then the words
 * (`min-w-0 flex-1`), then any `RowControl`. `ground`: what the list stands on, `page` (the default)
 * or `surface` (inside a card).
 */
function ListRow({ ground, className, ...props }: ListRowProps) {
  return (
    <li
      data-slot="list-row"
      data-row=""
      className={cn(listRowVariants({ ground }), className)}
      {...props}
    />
  );
}

export { List, ListRow, RowChevron, RowControl, RowLink };
export type { ListRowProps, RowLinkProps };

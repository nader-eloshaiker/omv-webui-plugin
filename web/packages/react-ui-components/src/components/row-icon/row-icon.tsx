// SPDX-License-Identifier: GPL-3.0-or-later
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "../../utils";

/*
 * The icon stands on the row with no tile (owner, 2026-12-07), as an area's icon does: it fills the
 * box the tile had, so the words beside it do not move, and grows into the space the tile's padding
 * took. The stroke is set per size in the icon's own units, so the outline keeps the weight of the
 * row's words: 1.75px at 24 and about 1.85px at 28, for lucide and the custom set alike.
 */
const rowIconVariants = cva("inline-grid shrink-0 place-items-center", {
  variants: {
    size: {
      // In a 32px slot: the pickers' rows, a table's name cell.
      default: "size-8 [&>svg]:size-6 [&>svg]:[stroke-width:1.75]",
      // In a 36px slot: a settings row with a title and a line under it.
      lg: "size-9 [&>svg]:size-7 [&>svg]:[stroke-width:1.6]",
    },
  },
  defaultVariants: { size: "default" },
});

interface RowIconProps
  extends
    Omit<React.ComponentProps<"span">, "children">,
    VariantProps<typeof rowIconVariants> {
  /** The icon, lucide or the custom set (`<Icon name="shared-folder" motion="none" />`). */
  children: React.ReactElement;
}

/**
 * The icon that leads a row (a shared folder, a group, "Change the password", "Delete the person"):
 * no tile behind it. Two tones, as an area's icon: the outline in the row's ink, the inside of its
 * closed shapes in the enclosing area's fill (css-ui-style src/areas.css). Decorative: the row's words
 * say what it is.
 */
function RowIcon({ size, className, children, ...props }: RowIconProps) {
  return (
    <span
      aria-hidden="true"
      data-slot="row-icon"
      className={cn(rowIconVariants({ size }), className)}
      {...props}
    >
      {children}
    </span>
  );
}

export { RowIcon };
export type { RowIconProps };

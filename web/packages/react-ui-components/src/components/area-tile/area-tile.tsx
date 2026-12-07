// SPDX-License-Identifier: GPL-3.0-or-later
import { cva } from "class-variance-authority";
import type * as React from "react";
import { cn } from "../../utils";

/** The areas of the menu, each with its own hue (design/tokens.css, "Areas"). */
type Area = "brand" | "storage" | "network" | "users" | "services" | "system";

/*
 * The icon fills its box: there is no tile behind it (owner, 2026-12-07). The box keeps the size the
 * tile had, so a heading beside it does not move. The stroke is set in the icon's own units for each
 * size, so the outline keeps the weight of the words beside it as the icon grows (a lucide icon draws
 * at 2 and a custom icon at its `size`, both too heavy at 44px): about 1.75px beside a menu label,
 * 1.9px beside a section heading and 2.4px beside a page title.
 */
const tileVariants = cva("inline-grid shrink-0 place-items-center text-area", {
  variants: {
    size: {
      // Beside a menu group's name, and an area's name on the dashboard's scan line.
      nav: "size-7 compact:size-6 [&>svg]:size-6 [&>svg]:[stroke-width:1.75] compact:[&>svg]:size-5",
      // Beside a section's heading: what the section is about, at a glance.
      section: "size-8 [&>svg]:size-7 [&>svg]:[stroke-width:1.625]",
      // Beside a page's title, in place of a paragraph saying what the page is for.
      page: "size-12 compact:size-10 [&>svg]:size-11 [&>svg]:[stroke-width:1.3] compact:[&>svg]:size-9",
    },
  },
  defaultVariants: { size: "page" },
});

interface AreaTileProps extends React.ComponentProps<"span"> {
  /** Its area, for its hue. Left out, the area of the enclosing `data-area`. */
  area?: Area;
  size?: "nav" | "section" | "page";
  /** The icon, lucide or the custom set: decorative, beside words that name the thing. */
  children: React.ReactElement;
}

/**
 * An area's icon, standing on the page in the area's hue: beside a menu group's name, a section's
 * heading and a page's title, so the reader sees where they are by colour and shape before reading.
 * Two tones and no tile: the outline in the area's ink, the inside of its closed shapes in the
 * area's fill (css-ui-style src/areas.css says which shapes fill). Decorative. The page's icon
 * arrives once.
 */
function AreaTile({
  area,
  size = "page",
  className,
  children,
  ...props
}: AreaTileProps) {
  return (
    <span
      aria-hidden="true"
      data-slot={
        size === "page"
          ? "area-tile"
          : size === "section"
            ? "section-icon"
            : "area-tile-nav"
      }
      data-area={area}
      className={cn(tileVariants({ size }), className)}
      {...props}
    >
      {children}
    </span>
  );
}

export { AreaTile };
export type { Area, AreaTileProps };

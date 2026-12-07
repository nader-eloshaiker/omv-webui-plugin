// SPDX-License-Identifier: GPL-3.0-or-later
import { cva } from "class-variance-authority";
import type * as React from "react";
import { cn } from "../../utils";

/** The areas of the menu, each with its own hue (design/tokens.css, "Areas"). */
type Area = "brand" | "storage" | "network" | "users" | "services" | "system";

const tileVariants = cva(
  "inline-grid shrink-0 place-items-center bg-area-wash text-area",
  {
    variants: {
      size: {
        // Beside a menu group's name.
        nav: "size-7 rounded-[0.5rem] compact:size-6 [&_svg]:size-4",
        // Beside a section's heading: what the section is about, at a glance.
        section: "size-8 rounded-[0.5625rem] [&_svg]:size-5",
        // Beside a page's title, in place of a paragraph saying what the page is for.
        page: "size-12 rounded-control compact:size-10 [&_svg]:size-6",
      },
    },
    defaultVariants: { size: "page" },
  },
);

interface AreaTileProps extends React.ComponentProps<"span"> {
  /** Its area, for its hue. Left out, the area of the enclosing `data-area`. */
  area?: Area;
  size?: "nav" | "section" | "page";
  /** The icon: decorative, beside words that name the thing. */
  children: React.ReactElement;
}

/**
 * An area's icon on a tile of the area's wash: beside a menu group's name and a page's title, so the
 * reader sees where they are by colour and shape before reading. Decorative. The page tile arrives
 * once (css-ui-style src/areas.css).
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

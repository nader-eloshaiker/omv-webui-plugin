// SPDX-License-Identifier: GPL-3.0-or-later
// An area's icon (owner, 2026-12-07): decorative, in its area's hue, with no tile behind it. The icon
// fills the box the tile had, so the words beside it stay where they were.
import { render } from "@testing-library/react";
import { Cpu } from "lucide-react";
import { describe, expect, it } from "vitest";
import { Icon } from "../icon/icon";
import { AreaTile } from "./area-tile";

describe("AreaTile", () => {
  it("is decorative, in its area's ink, with no ground behind the icon", () => {
    const { container } = render(
      <AreaTile area="network">
        <Cpu />
      </AreaTile>,
    );
    const tile = container.firstElementChild as HTMLElement;
    expect(tile).toHaveAttribute("aria-hidden", "true");
    expect(tile).toHaveAttribute("data-area", "network");
    expect(tile).toHaveAttribute("data-slot", "area-tile");
    expect(tile.className).toMatch(/\btext-area\b/u);
    expect(tile.className).not.toMatch(/(^|\s)bg-/u);
    expect(tile.className).not.toMatch(/\brounded/u);
  });

  it.each([
    ["nav", "area-tile-nav", "size-7", "[&>svg]:size-6"],
    ["section", "section-icon", "size-8", "[&>svg]:size-7"],
    ["page", "area-tile", "size-12", "[&>svg]:size-11"],
  ] as const)(
    "keeps the %s box and lets the icon fill it",
    (size, slot, box, icon) => {
      const { container } = render(
        <AreaTile size={size}>
          <Icon name="disk-hdd" size={24} />
        </AreaTile>,
      );
      const tile = container.firstElementChild as HTMLElement;
      expect(tile).toHaveAttribute("data-slot", slot);
      expect(tile.classList).toContain(box);
      expect(tile.classList).toContain(icon);
    },
  );

  it("takes the enclosing area when it names none, and merges a class last", () => {
    const { container } = render(
      <div data-area="users">
        <AreaTile size="nav" className="scale-110">
          <Cpu />
        </AreaTile>
      </div>,
    );
    const tile = container.querySelector("[data-slot=area-tile-nav]");
    expect(tile).not.toHaveAttribute("data-area");
    expect(tile?.className).toMatch(/scale-110$/u);
  });
});

// SPDX-License-Identifier: GPL-3.0-or-later
// What a story cannot pin: one home folder per person up to three and the count after them, the
// connectors drawn when on and tracks when off, the off words, the cut with its words, the
// placeholder before a folder is chosen, and the names as text.
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HomesPicture, type HomesPictureProps } from "./homes-picture";

const BASE: HomesPictureProps = {
  state: "on",
  folder: { name: "Homes", drive: "Data drive" },
  people: ["alex", "jo", "kim", "robin", "sam"],
  more: "and 2 more",
};

function picture(props: Partial<HomesPictureProps> = {}) {
  const { container } = render(<HomesPicture {...BASE} {...props} />);
  const root = container.querySelector<HTMLElement>(
    "[data-slot=homes-picture]",
  );
  if (!root) {
    throw new Error("no picture");
  }
  return root;
}

const drawn = (root: Element) =>
  Array.from(root.querySelectorAll("[data-part=line]")).map((l) =>
    l.hasAttribute("data-on"),
  );

describe("HomesPicture", () => {
  it("is decorative", () => {
    expect(picture()).toHaveAttribute("aria-hidden", "true");
  });

  it("draws the folder, three home folders with their locks and the count, every connector on", () => {
    const root = picture();
    expect(root).toHaveTextContent("HomesData drive");
    const homes = root.querySelectorAll("[data-part=home]");
    expect(Array.from(homes).map((h) => h.textContent)).toEqual([
      "alex",
      "jo",
      "kim",
    ]);
    expect(root.querySelectorAll("[data-part=lock]")).toHaveLength(3);
    expect(root).toHaveTextContent("and 2 more");
    expect(drawn(root)).toEqual([true, true, true, true, true]);
  });

  it("leaves the connectors as tracks and fades the home folders while off", () => {
    const root = picture({ state: "off", offWords: "Home folders are off" });
    expect(drawn(root).some(Boolean)).toBe(false);
    expect(root).toHaveTextContent("Home folders are off");
    expect(root.querySelector("[data-part=homes]")).toHaveClass("opacity-55");
    expect(
      root.querySelectorAll('[data-part=chip][data-state="off"]'),
    ).toHaveLength(3);
  });

  it("cuts the line at the folder in the critical stroke and fades all after it", () => {
    const root = picture({ state: "broken", breakWords: ["Not", "mounted"] });
    const cut = root.querySelector("[data-part=cut]");
    expect(cut).toHaveAttribute("data-tone", "critical");
    expect(cut).toHaveTextContent("Notmounted");
    expect(root.querySelector("[data-part=homes]")).toHaveClass("opacity-40");
  });

  it("draws the placeholder dashed before a folder is chosen", () => {
    const root = picture({
      state: "off",
      folder: { name: "", placeholder: "A shared folder" },
    });
    expect(
      root.querySelector('[data-part=node][data-state="new"]'),
    ).not.toBeNull();
    expect(root).toHaveTextContent("A shared folder");
  });

  it("draws one connector to a single person, with no bracket and no count", () => {
    const root = picture({ people: ["alex"] });
    expect(drawn(root)).toHaveLength(2);
    expect(root).not.toHaveTextContent("and 2 more");
  });

  it("renders names as text, never as markup", () => {
    const root = picture({ people: ["<b>x</b>"] });
    expect(root.querySelector("b")).toBeNull();
    expect(root).toHaveTextContent("<b>x</b>");
  });
});

// SPDX-License-Identifier: GPL-3.0-or-later
// What a story cannot pin: where the path is cut and how, which lines are drawn, the words as text,
// the avatars that pop in only when added, and the one light running only when `live` turns true.
import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReachPicture, type ReachPictureProps } from "./reach-picture";

const BASE: ReachPictureProps = {
  storage: { name: "Data drive", line: "1.4 TiB free" },
  folder: { name: "Photos" },
  smb: { label: "Windows and Mac", state: "used" },
  nfs: { label: "Linux, players", state: "notUsed", line: "Not shared" },
  people: {
    avatars: [
      { id: "alex", initials: "al" },
      { id: "sam", initials: "sa" },
    ],
    label: "2 people",
    line: "2 change",
  },
};

function picture(props: Partial<ReachPictureProps> = {}) {
  const { container, rerender } = render(
    <ReachPicture {...BASE} size="small" {...props} />,
  );
  const root = container.querySelector<HTMLElement>(
    "[data-slot=reach-picture]",
  );
  if (!root) {
    throw new Error("no picture");
  }
  return { root, rerender };
}

/** Whether each line is drawn, in the order they are drawn: smb, smb→people, nfs, nfs→people, fs. */
function lines(root: HTMLElement) {
  return Array.from(root.querySelectorAll("[data-part=line]")).map((line) =>
    line.hasAttribute("data-on"),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(Element.prototype, "animate");
});

describe("ReachPicture", () => {
  it("is decorative, and draws a row and a column at the large size", () => {
    const { container } = render(<ReachPicture {...BASE} />);
    const root = container.querySelector("[data-slot=reach-picture]");
    expect(root).toHaveAttribute("aria-hidden", "true");
    expect(
      Array.from(container.querySelectorAll("svg[data-orient]")).map((svg) =>
        svg.getAttribute("data-orient"),
      ),
    ).toEqual(["row", "column"]);
  });

  it("draws one compact row at the small size", () => {
    const { root } = picture();
    expect(root.querySelectorAll("svg[data-orient]")).toHaveLength(1);
  });

  it("draws the lines that reach and leaves the rest as tracks", () => {
    const { root } = picture();
    expect(lines(root)).toEqual([true, true, false, false, true]);
  });

  it("cuts the line at the storage in the critical stroke and fades all after it", () => {
    const { root } = picture({ folderBreak: ["Not", "mounted"] });
    const cut = root.querySelector("[data-part=cut]");
    expect(cut).toHaveAttribute("data-tone", "critical");
    expect(cut).toHaveTextContent("Notmounted");
    expect(lines(root)).toEqual([false, false, false, false, false]);
    expect(root.querySelectorAll("g.opacity-40")).toHaveLength(2);
  });

  it.each([
    ["offForNas", "muted", ["Off for the", "whole NAS"], false],
    ["notRunning", "critical", ["Not", "running"], true],
  ] as const)(
    "cuts the Windows and Mac line when it is %s, in the %s stroke",
    (state, tone, breakWords, lineOn) => {
      const { root } = picture({
        smb: { label: "Windows and Mac", state, breakWords },
      });
      const cut = root.querySelector("[data-part=cut]");
      expect(cut).toHaveAttribute("data-tone", tone);
      expect(cut).toHaveTextContent(breakWords.join(""));
      expect(lines(root)[0]).toBe(lineOn);
      expect(lines(root)[1]).toBe(false);
    },
  );

  it("leaves the lines to the people as tracks when nobody may open it", () => {
    const { root } = picture({
      people: { avatars: [], label: "Nobody yet", nobody: true },
    });
    expect(lines(root)).toEqual([true, false, false, false, true]);
    expect(root.querySelector("[data-part=people]")).toHaveAttribute(
      "data-nobody",
    );
  });

  it("draws a pending way in the pending stroke", () => {
    const { root } = picture({
      nfs: { label: "Linux, players", state: "pending" },
    });
    const [, , nfs, nfsPeople] = Array.from(
      root.querySelectorAll("[data-part=line]"),
    );
    expect(nfs?.querySelector("[data-pending]")).not.toBeNull();
    expect(nfsPeople?.querySelector("[data-pending]")).not.toBeNull();
    expect(lines(root)).toEqual([true, true, true, true, true]);
  });

  it("draws at most three avatars, and words as text", () => {
    const { root } = picture({
      folder: { name: "<b>Holiday</b>" },
      people: {
        avatars: [
          { id: "a", initials: "<i" },
          { id: "b", initials: "bb" },
          { id: "c", initials: "cc" },
          { id: "d", initials: "dd" },
        ],
        label: "4 people",
      },
    });
    expect(root.querySelectorAll("[data-part=avatar]")).toHaveLength(3);
    expect(root.querySelector("b")).toBeNull();
    expect(root.querySelector("i")).toBeNull();
    expect(root).toHaveTextContent("<b>Holiday</b>");
  });

  it("pops in only an avatar added after it opened", () => {
    const { root, rerender } = picture();
    expect(root.querySelector(".animate-pop-in")).toBeNull();
    rerender(
      <ReachPicture
        {...BASE}
        size="small"
        people={{
          ...BASE.people,
          avatars: [...BASE.people.avatars, { id: "robin", initials: "ro" }],
        }}
      />,
    );
    const popped = root.querySelectorAll(".animate-pop-in");
    expect(popped).toHaveLength(1);
    expect(popped[0]).toHaveTextContent("ro");
  });

  it("runs the light once when live turns true, and not under reduced motion", () => {
    const animate = vi.fn(() => ({ cancel: vi.fn() }));
    Object.defineProperty(Element.prototype, "animate", {
      configurable: true,
      value: animate,
    });
    const isLight = (call: unknown[]) =>
      (call[1] as { duration?: number } | undefined)?.duration !== undefined &&
      Array.isArray(call[0]) &&
      (call[0] as Keyframe[]).length === 3;
    const { rerender } = picture();
    expect(animate.mock.calls.filter(isLight)).toHaveLength(0);
    rerender(<ReachPicture {...BASE} size="small" live />);
    expect(animate.mock.calls.filter(isLight)).toHaveLength(1);

    animate.mockClear();
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("reduce"),
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const reduced = picture();
    reduced.rerender(<ReachPicture {...BASE} size="small" live />);
    expect(animate.mock.calls.filter(isLight)).toHaveLength(0);
  });
});

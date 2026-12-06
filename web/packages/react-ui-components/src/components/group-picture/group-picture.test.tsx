// SPDX-License-Identifier: GPL-3.0-or-later
// What a story cannot pin: the row and the column, how many avatars and folders are drawn and the
// count after them, the dashed ring and folder where there is nothing, the pending marks, the struck
// group with its folders faded, which connectors are drawn, and the words as text.
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GroupPicture, type GroupPictureProps } from "./group-picture";

const BASE: GroupPictureProps = {
  group: { name: "family", line: "Everyone at home" },
  members: [
    { id: "alex", initials: "al" },
    { id: "sam", initials: "sa" },
  ],
  membersLabel: "2 people",
  folders: [{ id: "Photos", name: "Photos", level: "read and change" }],
  noFolders: "No shared folders yet",
};

function picture(props: Partial<GroupPictureProps> = {}) {
  const view = render(<GroupPicture {...BASE} layout="column" {...props} />);
  const svg = view.container.querySelector("svg");
  if (!svg) {
    throw new Error("no picture");
  }
  return { ...view, svg };
}

const drawn = (svg: Element) =>
  Array.from(svg.querySelectorAll("[data-part=line]")).map((l) =>
    l.hasAttribute("data-on"),
  );

describe("GroupPicture", () => {
  it("is decorative, and draws a row and a column by default", () => {
    const { container } = render(<GroupPicture {...BASE} />);
    expect(
      container.querySelector("[data-slot=group-picture]"),
    ).toHaveAttribute("aria-hidden", "true");
    expect(
      Array.from(container.querySelectorAll("svg[data-orient]")).map((s) =>
        s.getAttribute("data-orient"),
      ),
    ).toEqual(["row", "column"]);
  });

  it("draws only the column when told", () => {
    const { container } = picture();
    expect(container.querySelectorAll("svg[data-orient]")).toHaveLength(1);
  });

  it("draws the members, the group and its folders with their levels, every connector on", () => {
    const { svg } = picture();
    expect(svg.querySelectorAll("[data-part=avatar]")).toHaveLength(2);
    expect(svg.querySelector("[data-part=group]")).toHaveTextContent(
      "familyEveryone at home",
    );
    expect(svg.querySelector("[data-part=folder]")).toHaveTextContent(
      "Photosread and change",
    );
    expect(drawn(svg).every(Boolean)).toBe(true);
  });

  it("draws five avatars then the count, and four folders then `more`", () => {
    const { svg } = picture({
      members: ["a", "b", "c", "d", "e", "f", "g"].map((id) => ({
        id,
        initials: id,
      })),
      folders: ["A", "B", "C", "D", "E"].map((n) => ({
        id: n,
        name: n,
        level: "read only",
      })),
      more: "and 1 more",
    });
    expect(svg.querySelectorAll("[data-part=avatar]")).toHaveLength(5);
    expect(svg.querySelector("[data-part=avatar-more]")).toHaveTextContent(
      "+2",
    );
    expect(svg.querySelectorAll("[data-part=folder]")).toHaveLength(4);
    expect(svg).toHaveTextContent("and 1 more");
  });

  it("draws a dashed ring and a dashed folder where there is nothing, and leaves the connectors as tracks", () => {
    const { svg } = picture({
      members: [],
      membersLabel: "Nobody yet",
      folders: [],
    });
    expect(svg.querySelector("[data-part=nobody]")).not.toBeNull();
    expect(
      svg.querySelector('[data-part=chip][data-state="empty"]'),
    ).not.toBeNull();
    expect(svg).toHaveTextContent("No shared folders yet");
    expect(drawn(svg).some(Boolean)).toBe(false);
  });

  it("dashes a member and a folder not saved in the pending stroke", () => {
    const { svg } = picture({
      members: [{ id: "kim", initials: "ki", pending: true }],
      membersLine: "kim not saved yet",
      membersLinePending: true,
      folders: [
        { id: "Docs", name: "Documents", level: "read only", pending: true },
      ],
    });
    expect(svg.querySelector("[data-part=avatar]")).toHaveAttribute(
      "data-pending",
      "true",
    );
    expect(
      svg.querySelector('[data-part=chip][data-state="pending"]'),
    ).not.toBeNull();
    expect(svg.querySelectorAll("[data-part=pending-line]").length).toBe(
      drawn(svg).length,
    );
    expect(svg.querySelector("text.fill-pending-label")).toHaveTextContent(
      "kim not saved yet",
    );
  });

  it("crosses the struck group out, fades its folders and keeps the people", () => {
    const { svg } = picture({
      group: { name: "family", state: "struck" },
      membersLine: "They stay on the NAS",
    });
    expect(svg.querySelector("[data-part=strike]")).not.toBeNull();
    expect(svg.querySelector("[data-part=folders]")).toHaveClass("opacity-40");
    expect(svg.querySelectorAll("[data-part=avatar]")).toHaveLength(2);
    expect(drawn(svg).some(Boolean)).toBe(false);
  });

  it("draws the placeholder in a new group before its name", () => {
    const { svg } = picture({
      group: { name: "", state: "new", placeholder: "Its name" },
    });
    expect(
      svg.querySelector('[data-part=node][data-state="new"]'),
    ).not.toBeNull();
    expect(
      svg.querySelector("text.fill-tertiary-foreground"),
    ).toHaveTextContent("Its name");
  });

  it("renders names as text, never as markup", () => {
    const { svg } = picture({
      group: { name: "<b>x</b>" },
      folders: [{ id: "x", name: "<img>", level: "read only" }],
    });
    expect(svg.querySelector("b, img")).toBeNull();
    expect(svg).toHaveTextContent("<b>x</b>");
  });
});

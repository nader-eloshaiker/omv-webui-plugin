// SPDX-License-Identifier: GPL-3.0-or-later
// What a story cannot pin: that a folder stands once, on the route that decides it; which routes and
// chips are drawn dashed in the pending stroke; the badges; "nothing yet" and "nothing more"; the
// count after four; the words as text; and that only a route added after the routes were read fans
// out.
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  AccessPicture,
  type AccessPictureProps,
  type AccessPictureRoute,
  type AccessPictureWords,
} from "./access-picture";

const WORDS: AccessPictureWords = {
  own: ["Their own", "access"],
  ownShort: ["Own"],
  levels: {
    rw: "read and change",
    ro: "read only",
    blocked: "blocked",
    none: "taken away",
  },
  guests: ["and anyone on", "your network"],
  nothingMore: "nothing more",
  opensNothing: "opens nothing yet",
  nothingYet: "Nothing yet",
  more: (count) => `and ${String(count)} more`,
  admin: "Administrator",
  ssh: "SSH",
};

const OWN: AccessPictureRoute = {
  id: "own",
  kind: "own",
  name: "own",
  folders: [
    { id: "Music", name: "Music", level: "rw" },
    { id: "Films", name: "Films", level: "blocked" },
  ],
};
const FAMILY: AccessPictureRoute = {
  id: "group:family",
  kind: "group",
  name: "family",
  folders: [{ id: "Photos", name: "Photos", level: "ro", guests: true }],
};
const KIDS: AccessPictureRoute = {
  id: "group:kids",
  kind: "group",
  name: "kids",
  folders: [{ id: "Games", name: "Games", level: "ro" }],
};

const BASE: AccessPictureProps = {
  person: { name: "alex", initials: "al" },
  routes: [OWN, FAMILY],
  words: WORDS,
};

/** The one drawing at the compact size. */
function picture(props: Partial<AccessPictureProps> = {}) {
  const view = render(<AccessPicture {...BASE} size="compact" {...props} />);
  const svg = view.container.querySelector("svg");
  if (!svg) {
    throw new Error("no picture");
  }
  return { ...view, svg };
}

const folderNames = (route: Element) =>
  Array.from(route.querySelectorAll("[data-part=folder] text")).map(
    (t) => t.textContent,
  );

describe("AccessPicture", () => {
  it("is decorative, and draws the wide and the compact drawing at the large size", () => {
    const { container } = render(<AccessPicture {...BASE} />);
    const root = container.querySelector("[data-slot=access-picture]");
    expect(root).toHaveAttribute("aria-hidden", "true");
    expect(
      Array.from(container.querySelectorAll("svg[data-size]")).map((svg) =>
        svg.getAttribute("data-size"),
      ),
    ).toEqual(["large", "compact"]);
  });

  it("draws one row per route, each folder on the route that decides it", () => {
    const { svg } = picture({ size: "large" });
    const routes = svg.querySelectorAll("[data-part=route]");
    expect(Array.from(routes).map((r) => r.getAttribute("data-kind"))).toEqual([
      "own",
      "group",
    ]);
    expect(routes[0]).toHaveTextContent("Their ownaccess");
    expect(folderNames(routes[0] as Element)).toContain("Music");
    expect(folderNames(routes[1] as Element)).toContain("Photos");
    expect(folderNames(routes[1] as Element)).not.toContain("Music");
  });

  it("writes the level and the guests' words only at the large size", () => {
    const large = picture({ size: "large" }).svg;
    expect(large).toHaveTextContent("read and change");
    expect(large).toHaveTextContent("and anyone on");
    const { svg } = picture();
    expect(svg).not.toHaveTextContent("read and change");
    expect(svg).toHaveTextContent("Own");
  });

  it("strikes a blocked folder through", () => {
    const { svg } = picture();
    const films = svg.querySelector('[data-part=folder][data-level="blocked"]');
    expect(films?.querySelector("text.line-through")).toHaveTextContent(
      "Films",
    );
  });

  it("puts the badges on the person and their words under the name", () => {
    const { svg } = picture({
      person: { name: "lee", initials: "le", admin: true, ssh: true },
    });
    expect(svg.querySelector("[data-part=badge-admin]")).not.toBeNull();
    expect(svg.querySelector("[data-part=badge-ssh]")).not.toBeNull();
    expect(svg.querySelector("[data-part=person]")).toHaveTextContent(
      "leleeAdministratorSSH",
    );
  });

  it("dashes a route, a folder and a badge not saved in the pending stroke", () => {
    const { svg } = picture({
      person: { name: "alex", initials: "al", admin: true, adminPending: true },
      routes: [
        {
          ...OWN,
          folders: [{ id: "Music", name: "Music", level: "rw", pending: true }],
        },
        { ...KIDS, pending: true },
      ],
    });
    expect(svg.querySelector("[data-part=badge-admin]")).toHaveAttribute(
      "data-pending",
      "true",
    );
    expect(
      svg.querySelector('[data-part=route][data-kind="group"]'),
    ).toHaveAttribute("data-pending", "true");
    expect(
      svg.querySelectorAll("[data-part=pending-line]").length,
    ).toBeGreaterThan(0);
    // The folder changed on a saved route has its own dashed outline; the one on the new route not.
    expect(
      svg.querySelectorAll("[data-part=folder] rect.stroke-pending-stroke"),
    ).toHaveLength(1);
  });

  it("says nothing yet when no route opens anything", () => {
    const { svg } = picture({ routes: [] });
    expect(svg.querySelector("[data-part=nothing-yet]")).toHaveTextContent(
      "Nothing yet",
    );
    expect(svg.querySelectorAll("[data-part=route]")).toHaveLength(0);
  });

  it("says nothing more, or opens nothing yet, on a group row with no folder of its own", () => {
    const { svg } = picture({
      routes: [
        OWN,
        { ...KIDS, folders: [] },
        {
          id: "group:guests",
          kind: "group",
          name: "guests",
          folders: [],
          opensNothing: true,
        },
      ],
    });
    const routes = svg.querySelectorAll("[data-part=route]");
    expect(routes[1]).toHaveTextContent("nothing more");
    expect(routes[2]).toHaveTextContent("opens nothing yet");
  });

  it("draws four folders on a route, then the count of the rest", () => {
    const { svg } = picture({
      routes: [
        {
          ...OWN,
          folders: ["A", "B", "C", "D", "E", "F"].map((n) => ({
            id: n,
            name: n,
            level: "rw" as const,
          })),
        },
      ],
    });
    expect(svg.querySelectorAll("[data-part=folder]")).toHaveLength(4);
    expect(svg).toHaveTextContent("and 2 more");
  });

  it("renders names and words as text, never as markup", () => {
    const { svg } = picture({
      person: { name: "<b>x</b>", initials: "<i" },
      routes: [{ ...OWN, folders: [{ id: "x", name: "<img>", level: "rw" }] }],
    });
    expect(svg.querySelector("b, img, i")).toBeNull();
    expect(svg).toHaveTextContent("<b>x</b>");
  });

  it("fans out only a route added after the routes were read", () => {
    const { svg, rerender } = picture({ routes: [OWN, FAMILY] });
    expect(svg.querySelector(".animate-pop-in")).toBeNull();
    rerender(
      <AccessPicture {...BASE} size="compact" routes={[OWN, FAMILY, KIDS]} />,
    );
    const kids = svg.querySelectorAll("[data-part=route]")[2];
    expect(kids?.querySelector(".animate-pop-in")).not.toBeNull();
    expect(
      svg
        .querySelectorAll("[data-part=route]")[1]
        ?.querySelector(".animate-pop-in"),
    ).toBeNull();
  });

  it("takes routes arriving before `routesRead` as data, not as news", () => {
    const { svg, rerender } = picture({ routes: [], routesRead: false });
    rerender(
      <AccessPicture
        {...BASE}
        size="compact"
        routes={[OWN, FAMILY]}
        routesRead
      />,
    );
    expect(svg.querySelector(".animate-pop-in")).toBeNull();
  });
});

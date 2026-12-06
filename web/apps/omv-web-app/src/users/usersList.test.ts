// SPDX-License-Identifier: GPL-3.0-or-later
import type { UserAccount } from "@omv-webui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import {
  clampPage,
  filterCounts,
  matchesFilter,
  matchesSearch,
  pageOfGroups,
  peopleGroups,
  personItems,
  usersSummary,
  warnedGroupsOf,
  type PersonItem,
} from "./usersList.ts";

const alex: UserAccount = {
  name: "alex",
  comment: "Alex at home",
  email: "alex@example.org",
  groups: ["users", "openmediavault-admin", "family", "sudo"],
};
const robin: UserAccount = {
  name: "robin",
  comment: "",
  email: "",
  groups: ["users", "_ssh", "family", "kids", "audio"],
};
const sam: UserAccount = { name: "sam", groups: ["users"] };
const user10: UserAccount = { name: "user10", groups: ["users", "root"] };
const user9: UserAccount = { name: "user9", groups: ["users"] };
const GROUPS = [
  { name: "kids", members: ["robin"] },
  { name: "family", members: ["alex", "robin"] },
  { name: "team", members: ["sam"] },
];
const ALL = [robin, user10, sam, alex, user9];
const OPENS = new Map([
  ["alex", ["Documents", "Photos"]],
  ["robin", ["Photos"]],
  ["sam", []],
  ["user9", []],
  ["user10", ["Music"]],
]);

const items = (opens: Parameters<typeof personItems>[2] = OPENS) =>
  personItems(ALL, GROUPS, opens);
const names = (rows: readonly PersonItem[]) => rows.map((i) => i.user.name);

describe("the rows (2)", () => {
  it("joins each person with their OMV groups, warned system groups and what they can open, by name", () => {
    const rows = items();
    expect(names(rows)).toEqual(["alex", "robin", "sam", "user9", "user10"]);
    expect(rows[0]).toMatchObject({
      admin: true,
      ssh: false,
      groups: ["family"],
      warned: ["sudo"],
      canOpen: ["Documents", "Photos"],
    });
    // Groups from the person's own list and from a group's members, in natural order.
    expect(rows[1]).toMatchObject({
      ssh: true,
      groups: ["family", "kids"],
      warned: [],
    });
    expect(rows[2]?.groups).toEqual(["team"]);
    // root lets a person in over SSH, and is warned.
    expect(rows[4]).toMatchObject({ ssh: true, warned: ["root"] });
  });

  it("says when the groups or what each can open are not known", () => {
    const rows = personItems(ALL, undefined, "unknown");
    expect(rows.every((r) => r.groups === null)).toBe(true);
    expect(rows.every((r) => r.canOpen === "unknown")).toBe(true);
    expect(personItems([sam], GROUPS, "loading")[0]?.canOpen).toBe("loading");
  });

  it("does not warn about groups that only read logs or play sound", () => {
    expect(warnedGroupsOf(robin, GROUPS)).toEqual([]);
    expect(
      warnedGroupsOf({ groups: ["users", "adm", "docker"] }, GROUPS),
    ).toEqual(["docker"]);
  });
});

describe("search and the quick filters (2)", () => {
  it("searches the name, the description and the email address, ignoring case", () => {
    expect(matchesSearch(alex, "HOME")).toBe(true);
    expect(matchesSearch(alex, "example.org")).toBe(true);
    expect(matchesSearch(alex, "lex")).toBe(true);
    expect(matchesSearch(alex, "robin")).toBe(false);
    expect(matchesSearch(alex, "  ")).toBe(true);
  });

  it("filters administrators, SSH (with root), who cannot open anything and warned system groups", () => {
    const rows = items();
    const by = (f: Parameters<typeof matchesFilter>[1]) =>
      names(rows.filter((r) => matchesFilter(r, f)));
    expect(by("all")).toHaveLength(5);
    expect(by("admins")).toEqual(["alex"]);
    expect(by("ssh")).toEqual(["robin", "user10"]);
    expect(by("nothing")).toEqual(["sam", "user9"]);
    expect(by("system")).toEqual(["alex", "user10"]);
    expect(filterCounts(rows)).toEqual({
      all: 5,
      admins: 1,
      ssh: 2,
      nothing: 2,
      system: 2,
    });
  });

  it("counts nobody as unable to open anything while that is not known", () => {
    expect(filterCounts(items("unknown")).nothing).toBe(0);
    expect(filterCounts(items("loading")).nothing).toBe(0);
  });
});

describe("the groups of the table and its pages (2)", () => {
  it("puts administrators first, then people, leaving out an empty group", () => {
    const rows = items();
    expect(peopleGroups(rows).map((g) => [g.key, names(g.items)])).toEqual([
      ["admins", ["alex"]],
      ["people", ["robin", "sam", "user9", "user10"]],
    ]);
    expect(
      peopleGroups(rows.filter((r) => !r.admin)).map((g) => g.key),
    ).toEqual(["people"]);
  });

  it("pages across the groups in order", () => {
    const groups = peopleGroups(items());
    expect(
      pageOfGroups(groups, 0, 2).map((g) => [g.key, names(g.items)]),
    ).toEqual([
      ["admins", ["alex"]],
      ["people", ["robin"]],
    ]);
    expect(
      pageOfGroups(groups, 1, 2).map((g) => [g.key, names(g.items)]),
    ).toEqual([["people", ["sam", "user9"]]]);
    expect(pageOfGroups(groups, 2, 2).map((g) => names(g.items))).toEqual([
      ["user10"],
    ]);
  });

  it("clamps the page to the last that exists", () => {
    expect(clampPage(9, 120, 50)).toBe(2);
    expect(clampPage(-1, 120, 50)).toBe(0);
    expect(clampPage(3, 0, 50)).toBe(0);
  });
});

describe("the summary line (2)", () => {
  it("counts people, administrators, SSH and who cannot open anything, and names the warned", () => {
    expect(usersSummary(items())).toEqual({
      count: 5,
      admins: 1,
      ssh: 2,
      nothing: 2,
      warned: [
        { name: "alex", groups: ["sudo"] },
        { name: "user10", groups: ["root"] },
      ],
    });
  });

  it("leaves out who cannot open anything while that is not known", () => {
    expect(usersSummary(items("unknown")).nothing).toBeNull();
    expect(usersSummary([])).toMatchObject({ count: 0, nothing: 0 });
  });
});

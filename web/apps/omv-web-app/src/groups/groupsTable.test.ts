// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  SharedFolder,
  UserGroup,
} from "@omv-webui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import {
  filterCounts,
  folderOpensOfGroup,
  groupItems,
  groupsSummary,
  matchesFilter,
  matchesSearch,
  namesUpTo,
  pageOfGroups,
} from "./groupsTable.ts";

const folder = (
  name: string,
  privilege: { type: string; name: string; perms: number | string }[],
) =>
  ({ uuid: name, name, privileges: { privilege } }) as unknown as SharedFolder;

const FOLDERS = [
  folder("Photos", [
    { type: "group", name: "family", perms: 7 },
    { type: "group", name: "kids", perms: 0 },
  ]),
  folder("Media", [
    { type: "group", name: "family", perms: "5" },
    { type: "user", name: "kids", perms: 7 },
  ]),
  folder("Empty", []),
];

const GROUPS: UserGroup[] = [
  { name: "kids", members: ["sam", "robin"], comment: "" },
  { name: "family", members: ["alex", "robin"], comment: "Everyone at home" },
  { name: "group10", comment: "Tenth" },
  { name: "group9" },
];

describe("the Groups list (5)", () => {
  it("lists what the group's own entries open, by name, never Blocked or a person's entry", () => {
    expect(folderOpensOfGroup("family", FOLDERS)).toEqual([
      { name: "Media", level: "ro" },
      { name: "Photos", level: "rw" },
    ]);
    expect(folderOpensOfGroup("kids", FOLDERS)).toEqual([]);
  });

  it("joins the lists by name, members in natural order, or says why what each opens is not known", () => {
    const rows = groupItems(GROUPS, FOLDERS);
    expect(rows.map((r) => r.name)).toEqual([
      "family",
      "group9",
      "group10",
      "kids",
    ]);
    expect(rows[3]).toEqual({
      name: "kids",
      comment: "",
      members: ["robin", "sam"],
      opens: [],
    });
    expect(groupItems(GROUPS, "unknown")[0]?.opens).toBe("unknown");
    expect(groupItems(GROUPS, "loading")[0]?.opens).toBe("loading");
  });

  it("searches the name, the description and the members, ignoring case", () => {
    const rows = groupItems(GROUPS, FOLDERS);
    const found = (q: string) =>
      rows.filter((r) => matchesSearch(r, q)).map((r) => r.name);
    expect(found("HOME")).toEqual(["family"]);
    expect(found("sam")).toEqual(["kids"]);
    expect(found("  ")).toHaveLength(4);
  });

  it("filters the groups that open nothing and those with nobody in them", () => {
    const rows = groupItems(GROUPS, FOLDERS);
    const by = (f: Parameters<typeof matchesFilter>[1]) =>
      rows.filter((r) => matchesFilter(r, f)).map((r) => r.name);
    expect(by("opensNothing")).toEqual(["group9", "group10", "kids"]);
    expect(by("nobody")).toEqual(["group9", "group10"]);
    expect(filterCounts(rows)).toEqual({ all: 4, opensNothing: 3, nobody: 2 });
    // Not known is not "opens nothing".
    expect(filterCounts(groupItems(GROUPS, "unknown")).opensNothing).toBe(0);
  });

  it("sums up the groups, the different people in them, and those that open nothing", () => {
    expect(groupsSummary(groupItems(GROUPS, FOLDERS))).toEqual({
      count: 4,
      people: 3,
      opensNothing: 3,
    });
    expect(
      groupsSummary(groupItems(GROUPS, "loading")).opensNothing,
    ).toBeNull();
  });

  it("pages, clamping to the last page that exists", () => {
    const rows = Array.from({ length: 120 }, (_, i) => i);
    expect(pageOfGroups(rows, 2, 50)).toMatchObject({
      page: 2,
      pageCount: 3,
      from: 101,
      to: 120,
    });
    expect(pageOfGroups(rows, 9, 50).page).toBe(2);
    expect(pageOfGroups([], 0, 50)).toMatchObject({ from: 0, to: 0 });
  });

  it("names at most so many, and says how many more", () => {
    expect(namesUpTo(["a", "b", "c", "d", "e"], 3)).toEqual({
      shown: ["a", "b", "c"],
      more: 2,
    });
    expect(namesUpTo(["a"], 3)).toEqual({ shown: ["a"], more: 0 });
  });
});

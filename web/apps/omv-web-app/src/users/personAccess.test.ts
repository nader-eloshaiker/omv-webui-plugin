// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  SharedFolder,
  SmbShareRow,
  UserAccount,
  UserGroup,
} from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import { peopleIndex } from "../sharedFolders/accessModel.ts";
import { accessByAccount } from "./accessByAccount.ts";
import { foldersEachCanOpen } from "./canOpen.ts";
import {
  decideFolder,
  folderLine,
  groupOpens,
  opensOf,
  personFolders,
  pictureRoutes,
  type AccessState,
} from "./personAccess.ts";

type Entry = [type: "user" | "group", name: string, perms: 0 | 5 | 7];

const folder = (n: number, name: string, ...entries: Entry[]): SharedFolder =>
  ({
    uuid: `00000000-0000-4000-8000-00000000000${String(n)}`,
    name,
    comment: "",
    privileges:
      entries.length === 0
        ? ""
        : {
            privilege: entries.map(([type, who, perms]) => ({
              type,
              name: who,
              perms,
            })),
          },
  }) as SharedFolder;

const PHOTOS = folder(1, "Photos", ["user", "alex", 7], ["group", "family", 5]);
const MUSIC = folder(2, "Music", ["group", "family", 7]);
const FILMS = folder(3, "Films", ["user", "alex", 7], ["group", "kids", 0]);
const DOCS = folder(
  4,
  "Documents",
  ["user", "alex", 0],
  ["group", "family", 7],
);
const EMPTY = folder(5, "Empty");

const users: UserAccount[] = [
  { name: "alex", groups: ["users", "family", "kids"] },
  { name: "sam", groups: ["users", "family"] },
];
const groups: UserGroup[] = [
  { name: "family", members: [] },
  { name: "kids", members: [] },
  { name: "work", members: [] },
];
const shares = [
  { sharedfolderref: PHOTOS.uuid, guest: "allow" },
] as unknown as SmbShareRow[];

const rows = personFolders(
  accessByAccount(
    "user",
    "alex",
    [PHOTOS, MUSIC, FILMS, DOCS, EMPTY],
    users,
    groups,
    shares,
  ),
);
const byName = (name: string) => {
  const found = rows.find((r) => r.folder.name === name);
  if (found === undefined) {
    throw new Error(name);
  }
  return found;
};
const stored: AccessState = { choices: {}, groups: ["family", "kids"] };

describe("which route decides each folder (redesign-users 0, 10)", () => {
  it("follows the access model: a 0 anywhere refuses, else the most any route gives", () => {
    expect(decideFolder(byName("Photos"), "alex", stored)).toEqual({
      access: "rw",
      via: { kind: "own" },
    });
    expect(decideFolder(byName("Music"), "alex", stored)).toEqual({
      access: "rw",
      via: { kind: "group", group: "family" },
    });
    expect(decideFolder(byName("Films"), "alex", stored)).toEqual({
      access: "blocked",
      via: { kind: "group", group: "kids" },
    });
    expect(decideFolder(byName("Documents"), "alex", stored)).toEqual({
      access: "blocked",
      via: { kind: "own" },
    });
    expect(decideFolder(byName("Empty"), "alex", stored)).toBeNull();
  });

  it("agrees with the Users list's count for every person", () => {
    const lists = foldersEachCanOpen(
      [PHOTOS, MUSIC, FILMS, DOCS, EMPTY],
      peopleIndex(users, groups),
    );
    const opens = opensOf(rows, "alex", stored);
    expect([...opens.rw, ...opens.ro].sort()).toEqual(
      [...(lists.get("alex") ?? [])].sort(),
    );
  });

  it("follows the reader's choices and the groups as switched", () => {
    const now: AccessState = {
      choices: { [EMPTY.uuid]: "ro" },
      groups: ["family"],
    };
    expect(opensOf(rows, "alex", now)).toEqual({
      rw: ["Films", "Music", "Photos"],
      ro: ["Empty"],
    });
  });
});

describe("the line under a folder's row (3.3)", () => {
  it("names the group that gives as much as the row, or more", () => {
    expect(folderLine(byName("Music"), "alex", stored)).toEqual({
      kind: "through",
      access: "rw",
      group: "family",
    });
    // Their own Read and change is more than family's Read only: the row decides, no line.
    expect(folderLine(byName("Photos"), "alex", stored)).toBeNull();
    expect(
      folderLine(byName("Photos"), "alex", {
        ...stored,
        choices: { [PHOTOS.uuid]: "ro" },
      }),
    ).toEqual({ kind: "through", access: "ro", group: "family" });
  });

  it("says a group's 0 refuses whatever is chosen, and their own 0 refuses a group's access", () => {
    expect(folderLine(byName("Films"), "alex", stored)).toEqual({
      kind: "blockedThrough",
      group: "kids",
    });
    expect(folderLine(byName("Documents"), "alex", stored)).toEqual({
      kind: "blockedOwn",
      group: "family",
    });
  });
});

describe("what each group opens (3.4)", () => {
  it("lists the folders a group gives Read and change or Read only, not a 0", () => {
    expect(groupOpens(rows, "family")).toEqual([
      "Documents",
      "Music",
      "Photos",
    ]);
    expect(groupOpens(rows, "kids")).toEqual([]);
  });
});

describe("the access picture's routes (1.1)", () => {
  it("draws each folder once, on the route that decides it", () => {
    const routes = pictureRoutes(rows, "alex", stored);
    expect(routes.map((r) => r.id)).toEqual([
      "own",
      "group:family",
      "group:kids",
    ]);
    expect(routes[0]?.folders.map((f) => [f.name, f.level, f.guests])).toEqual([
      ["Documents", "blocked", false],
      ["Photos", "rw", true],
    ]);
    expect(routes[1]?.folders.map((f) => [f.name, f.level])).toEqual([
      ["Music", "rw"],
    ]);
    expect(routes[2]?.folders.map((f) => [f.name, f.level])).toEqual([
      ["Films", "blocked"],
    ]);
    expect(routes[2]?.opensNothing).toBe(true);
  });

  it("marks what is changed and not saved, and keeps access taken away on their own row", () => {
    const now: AccessState = {
      choices: { [PHOTOS.uuid]: "none", [EMPTY.uuid]: "ro" },
      groups: ["kids", "work"],
    };
    const routes = pictureRoutes(rows, "alex", now, stored);
    expect(routes.map((r) => [r.id, r.pending])).toEqual([
      ["own", undefined],
      ["group:kids", false],
      ["group:work", true],
    ]);
    expect(routes[0]?.folders.map((f) => [f.name, f.level, f.pending])).toEqual(
      [
        ["Documents", "blocked", false],
        ["Empty", "ro", true],
        ["Music", "none", true],
        ["Photos", "none", true],
      ],
    );
  });

  it("draws no own route when it decides nothing, and nothing at all for no route", () => {
    expect(pictureRoutes(rows, "sam", { choices: {}, groups: [] })).toEqual([]);
  });
});

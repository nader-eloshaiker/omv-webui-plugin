// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  SharedFolder,
  UserAccount,
  UserGroup,
} from "@omv-webui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import {
  accessModel,
  effectiveAccess,
  openersOf,
  peopleIndex,
} from "../sharedFolders/accessModel.ts";
import { foldersEachCanOpen } from "./canOpen.ts";

type Entry = [type: "user" | "group", name: string, perms: number | string];

const folder = (name: string, ...entries: Entry[]) =>
  ({
    uuid: name,
    name,
    privileges:
      entries.length === 0
        ? ""
        : {
            privilege: entries.map(([type, n, perms]) => ({
              type,
              name: n,
              perms,
            })),
          },
  }) as unknown as SharedFolder;

const USERS: UserAccount[] = [
  { name: "alex", groups: ["users", "openmediavault-admin", "family"] },
  { name: "robin", groups: ["users", "_ssh", "family", "kids"] },
  { name: "sam", groups: ["users"] },
  // In a group only through its member list.
  { name: "jo", groups: ["users"] },
];
const GROUPS: UserGroup[] = [
  { name: "family", members: ["alex", "robin"] },
  { name: "kids", members: ["robin", "jo"] },
];
const index = peopleIndex(USERS, GROUPS);
const opens = (...folders: SharedFolder[]) =>
  Object.fromEntries(foldersEachCanOpen(folders, index));

describe("what each person can open (redesign-users 2)", () => {
  it("counts a person's own entry, and a group's for its members", () => {
    expect(
      opens(
        folder("Photos", ["group", "family", 7]),
        folder("Backups", ["user", "sam", 5]),
        folder("Kids", ["group", "kids", 5]),
      ),
    ).toEqual({
      alex: ["Photos"],
      robin: ["Kids", "Photos"],
      sam: ["Backups"],
      jo: ["Kids"],
    });
  });

  it("lists the folders in natural order, and an empty list for someone who can open none", () => {
    expect(
      opens(
        folder("Folder10", ["user", "alex", 7]),
        folder("Folder9", ["user", "alex", 7]),
        folder("Empty"),
      ),
    ).toEqual({ alex: ["Folder9", "Folder10"], robin: [], sam: [], jo: [] });
  });

  it("refuses a 0 for the person or any of their groups, whatever else gives access (shares 0.4)", () => {
    expect(
      opens(
        // Their own 0 refuses, though their group gives access.
        folder("Photos", ["group", "family", 7], ["user", "alex", 0]),
        // A group's 0 refuses its members, though their own entry gives access.
        folder("Music", ["user", "robin", 7], ["group", "kids", 0]),
      ),
    ).toEqual({ alex: [], robin: ["Photos"], sam: [], jo: [] });
  });

  it("gives nothing for entries of accounts that are not listed", () => {
    expect(
      opens(folder("Old", ["user", "gone", 7], ["group", "old-team", 5])),
    ).toEqual({ alex: [], robin: [], sam: [], jo: [] });
  });

  it("agrees with the Shared folders list's count and with a folder's own page, folder by folder", () => {
    const folders = [
      folder("A"),
      folder("B", ["user", "alex", 7]),
      folder("C", ["group", "family", 5]),
      folder("D", ["group", "family", 7], ["user", "alex", 0]),
      folder("E", ["user", "sam", 5], ["group", "family", 0]),
      folder("F", ["user", "gone", 7], ["group", "kids", "5"]),
      folder("G", ["user", "robin", 7], ["group", "kids", 0]),
    ];
    const each = foldersEachCanOpen(folders, index);
    for (const f of folders) {
      const here = [...each.values()].filter((list) =>
        list.includes(f.name),
      ).length;
      expect(here, f.name).toBe(openersOf(f.privileges, index).count);
      const model = accessModel(USERS, GROUPS, f.privileges);
      const page = model.rows.filter(
        (r) => r.kind === "user" && effectiveAccess(r, model, {}) !== "none",
      ).length;
      expect(here, f.name).toBe(page);
    }
  });
});

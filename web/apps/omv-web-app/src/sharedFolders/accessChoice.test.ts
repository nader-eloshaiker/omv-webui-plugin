// SPDX-License-Identifier: GPL-3.0-or-later
// sharedFolders/accessChoice.ts: the three cards of "Who can open it?" (redesign-shares 3.3, 4), on a
// new folder and on stored entries: the card a new folder opens at, the card the rows match, the card
// shown after the rows change, what each card sets, and whether anyone can open it.
import { CONTRACT_EXAMPLES } from "@omv-webui/react-api-omv/examples";
import type {
  SharedFolderPrivileges,
  UserAccount,
  UserGroup,
} from "@omv-webui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import {
  anyAccess,
  applyPreset,
  defaultWho,
  fitsPreset,
  initialChoices,
  opensAsTable,
  peopleCount,
  presetOf,
  shownPreset,
} from "./accessChoice.ts";
import { accessModel, privilegesToSave } from "./accessModel.ts";

const clone = <T>(value: unknown): T => JSON.parse(JSON.stringify(value)) as T;
const user = (name: string, groups: string[] = ["users"]): UserAccount => ({
  name,
  comment: "",
  groups,
});
const group = (name: string, members: string[] = []): UserGroup => ({
  name,
  members,
});
const people = (n: number) =>
  Array.from({ length: n }, (_, i) => user(`person${String(i + 1)}`));
const NONE = "" as unknown as SharedFolderPrivileges;

/** A new folder: alex in family, sam; nothing stored. */
const NEW = accessModel(
  [user("alex", ["users", "family"]), user("sam")],
  [group("family", ["alex"])],
  NONE,
);

const USERS = clone<UserAccount[]>(
  CONTRACT_EXAMPLES.userMgmtGetUserList.several.value.data,
);
const GROUPS = clone<UserGroup[]>(
  CONTRACT_EXAMPLES.userMgmtGetGroupList.several.value.data,
);
/** Photos: family and sam Read only, alex Read and write. */
const PHOTOS = accessModel(
  USERS,
  GROUPS,
  clone<SharedFolderPrivileges>(
    CONTRACT_EXAMPLES.shareMgmtGetList.withAccess.value.data[1]?.privileges,
  ),
);

describe("how a new folder opens", () => {
  it("opens at everyone for ten people or fewer, at nobody chosen for more", () => {
    expect(defaultWho(accessModel(people(10), [], NONE))).toBe("everyone");
    expect(defaultWho(accessModel(people(11), [], NONE))).toBe("chosen");
    expect(initialChoices(NEW)).toEqual({
      "user:alex": "rw",
      "user:sam": "rw",
    });
    expect(initialChoices(accessModel(people(11), [], NONE))).toEqual({});
  });

  it("opens the rows as the table only past twelve people and groups", () => {
    expect(opensAsTable(accessModel(people(12), [], NONE))).toBe(false);
    expect(opensAsTable(accessModel(people(12), [group("g")], NONE))).toBe(
      true,
    );
  });

  it("counts the people, never the web administrator", () => {
    expect(peopleCount(PHOTOS)).toBe(USERS.length);
    const withAdmin = accessModel(
      [...USERS, { ...(USERS[0] as UserAccount), name: "admin" }],
      GROUPS,
      NONE,
    );
    expect(peopleCount(withAdmin)).toBe(USERS.length);
  });
});

describe("the card the rows match", () => {
  it("chooses the card stored entries match, and the third for anything else", () => {
    expect(presetOf(PHOTOS, {})).toBe("chosen");
    expect(presetOf(PHOTOS, applyPreset(PHOTOS, {}, "everyone"))).toBe(
      "everyone",
    );
    expect(presetOf(PHOTOS, applyPreset(PHOTOS, {}, "readSome"))).toBe(
      "readSome",
    );
    expect(presetOf(accessModel([], [], NONE), {})).toBe("chosen");
  });

  it("keeps the card chosen while the rows fit it, else shows the one they match", () => {
    const allRead = applyPreset(NEW, initialChoices(NEW), "readSome");
    // Nobody changes files yet: still the card the reader chose.
    expect(shownPreset(NEW, allRead, "readSome")).toBe("readSome");
    expect(shownPreset(NEW, { ...allRead, "user:sam": "rw" }, "readSome")).toBe(
      "readSome",
    );
    // Someone can no longer read: the rows match only the third.
    expect(
      shownPreset(NEW, { ...allRead, "user:sam": "none" }, "readSome"),
    ).toBe("chosen");
    // Everyone here, until a person no longer reads and changes.
    expect(
      shownPreset(NEW, { "user:alex": "rw", "user:sam": "ro" }, "everyone"),
    ).toBe("readSome");
    expect(fitsPreset(NEW, {}, "chosen")).toBe(true);
  });
});

describe("what each card sets", () => {
  it("sets people only; groups are left as they are", () => {
    const all = applyPreset(PHOTOS, {}, "everyone");
    expect(privilegesToSave(PHOTOS, all)).toContainEqual({
      type: "group",
      name: "family",
      perms: 5,
    });
    expect(applyPreset(NEW, { "group:family": "ro" }, "everyone")).toEqual({
      "group:family": "ro",
      "user:alex": "rw",
      "user:sam": "rw",
    });
  });

  it("gives everyone Read only and keeps who changes files on the second card", () => {
    const saved = privilegesToSave(PHOTOS, applyPreset(PHOTOS, {}, "readSome"));
    expect(saved).toContainEqual({ type: "user", name: "alex", perms: 7 });
    expect(saved).toContainEqual({ type: "user", name: "robin", perms: 5 });
  });

  it("starts the second card from Read only when every person changes files", () => {
    expect(applyPreset(NEW, initialChoices(NEW), "readSome")).toEqual({
      "user:alex": "ro",
      "user:sam": "ro",
    });
  });

  it("puts every person back to what is stored on the third card", () => {
    expect(applyPreset(NEW, initialChoices(NEW), "chosen")).toEqual({});
    expect(
      applyPreset(PHOTOS, { "user:sam": "rw", "group:family": "rw" }, "chosen"),
    ).toEqual({ "group:family": "rw" });
  });
});

describe("anyAccess (0.9)", () => {
  it("is false only while no row lets anyone in", () => {
    expect(anyAccess(NEW, {})).toBe(false);
    expect(anyAccess(NEW, { "group:family": "ro" })).toBe(true);
    expect(anyAccess(NEW, initialChoices(NEW))).toBe(true);
  });
});

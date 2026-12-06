// SPDX-License-Identifier: GPL-3.0-or-later
// sharedFolders/accessPresets.ts: the three cards of "Who can open it" (redesign-shares 3.3).
import { CONTRACT_EXAMPLES } from "@omv-webui/react-api-omv/examples";
import type {
  SharedFolderPrivileges,
  UserAccount,
  UserGroup,
} from "@omv-webui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import { accessModel, privilegesToSave } from "./accessModel.ts";
import { applyPreset, peopleCount, presetOf } from "./accessPresets.ts";

const clone = <T>(value: unknown): T => JSON.parse(JSON.stringify(value)) as T;
const USERS = clone<UserAccount[]>(
  CONTRACT_EXAMPLES.userMgmtGetUserList.several.value.data,
);
const GROUPS = clone<UserGroup[]>(
  CONTRACT_EXAMPLES.userMgmtGetGroupList.several.value.data,
);
/** family and sam Read only, alex Read and write. */
const PHOTOS = clone<SharedFolderPrivileges>(
  CONTRACT_EXAMPLES.shareMgmtGetList.withAccess.value.data[1]?.privileges,
);
const NONE = "" as unknown as SharedFolderPrivileges;

describe("the cards of Who can open it (3.3)", () => {
  const model = accessModel(USERS, GROUPS, PHOTOS);

  it("counts the people, never the web administrator", () => {
    expect(peopleCount(model)).toBe(USERS.length);
    const withAdmin = accessModel(
      [...USERS, { ...(USERS[0] as UserAccount), name: "admin" }],
      GROUPS,
      PHOTOS,
    );
    expect(peopleCount(withAdmin)).toBe(USERS.length);
  });

  it("chooses the card the rows match", () => {
    expect(presetOf(model, {})).toBe("chosen");
    const all = applyPreset(model, {}, "everyone");
    expect(presetOf(model, all)).toBe("everyone");
    const some = applyPreset(model, {}, "readSome");
    expect(presetOf(model, some)).toBe("readSome");
    expect(presetOf(accessModel([], [], NONE), {})).toBe("chosen");
  });

  it("gives everyone Read only and keeps who changes files on the second card", () => {
    const some = applyPreset(model, {}, "readSome");
    const saved = privilegesToSave(model, some);
    expect(saved).toContainEqual({ type: "user", name: "alex", perms: 7 });
    expect(saved).toContainEqual({ type: "user", name: "robin", perms: 5 });
  });

  it("leaves groups as they are, and the third card changes nothing", () => {
    const all = applyPreset(model, {}, "everyone");
    expect(privilegesToSave(model, all)).toContainEqual({
      type: "group",
      name: "family",
      perms: 5,
    });
    expect(applyPreset(model, { "user:sam": "none" }, "chosen")).toEqual({
      "user:sam": "none",
    });
  });
});

// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  SharedFolder,
  SmbShareRow,
  UserAccount,
  UserGroup,
} from "@omv-webui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import { accessByAccount } from "./accessByAccount.ts";
import { personFolders } from "./personAccess.ts";
import {
  accountChange,
  afterPersonStep,
  draftEmpty,
  EMPTY_PERSON_DRAFT,
  personChanges,
  personProblems,
  planPersonSteps,
  recheckFolders,
  refusesSelf,
  savingFields,
  withAccess,
  withDescription,
  withEmail,
  withGroups,
  withPowers,
  type PersonBase,
} from "./personDraft.ts";

const folder = (
  n: number,
  name: string,
  ...entries: [type: "user" | "group", name: string, perms: 0 | 5 | 7][]
): SharedFolder =>
  ({
    uuid: `00000000-0000-4000-8000-00000000000${String(n)}`,
    name,
    comment: "",
    privileges: {
      privilege: entries.map(([type, who, perms]) => ({
        type,
        name: who,
        perms,
      })),
    },
  }) as SharedFolder;

const PHOTOS = folder(1, "Photos", ["user", "alex", 7]);
const MUSIC = folder(2, "Music", ["user", "alex", 5], ["user", "sam", 7]);
const ALEX: UserAccount = {
  name: "alex",
  groups: ["users", "family", "sudo"],
  shell: "/usr/sbin/nologin",
  comment: "Alex at home",
  email: "",
  sshpubkeys: [],
  disallowusermod: false,
};
const users: UserAccount[] = [ALEX, { name: "sam", groups: ["users"] }];
const groups: UserGroup[] = [
  { name: "family", members: [] },
  { name: "kids", members: [] },
];
// Photos is shared over SMB with guest access off: alex is the only one with access.
const shares = [
  { sharedfolderref: PHOTOS.uuid, guest: "no" },
] as unknown as SmbShareRow[];

const base: PersonBase = {
  person: ALEX,
  groups: ["family"],
  folders: personFolders(
    accessByAccount("user", "alex", [PHOTOS, MUSIC], users, groups, shares),
  ),
};

describe("the draft (redesign-users 3.8)", () => {
  it("forgets a change set back to what is stored", () => {
    const one = withAccess(base, EMPTY_PERSON_DRAFT, MUSIC.uuid, "rw");
    expect(one.access).toEqual({ [MUSIC.uuid]: "rw" });
    expect(one.openedOn[MUSIC.uuid]).toEqual(MUSIC.privileges);
    expect(draftEmpty(withAccess(base, one, MUSIC.uuid, "ro"))).toBe(true);
    expect(withGroups(base, EMPTY_PERSON_DRAFT, ["family"]).groups).toBeNull();
    expect(
      withPowers(base, EMPTY_PERSON_DRAFT, { admin: false, ssh: false }),
    ).toEqual(EMPTY_PERSON_DRAFT);
    expect(
      withDescription(base, EMPTY_PERSON_DRAFT, "Alex at home").description,
    ).toBeNull();
    expect(withEmail(base, EMPTY_PERSON_DRAFT, "").email).toBeNull();
  });

  it("counts each change once, and says which are powers", () => {
    let draft = withAccess(base, EMPTY_PERSON_DRAFT, MUSIC.uuid, "rw");
    draft = withGroups(base, draft, ["kids"]);
    draft = withPowers(base, draft, { admin: true });
    draft = withEmail(base, draft, "alex@example.org");
    const changes = personChanges(base, draft);
    expect(changes.count).toBe(5);
    expect(changes.folders.map((f) => f.folder.name)).toEqual(["Music"]);
    expect(changes.joined).toEqual(["kids"]);
    expect(changes.left).toEqual(["family"]);
    expect(changes.admin).toBe("make");
    expect(changes.powers).toBe(true);
    expect(changes.account).toBe(true);
    expect(savingFields(changes)).toEqual(["email"]);
  });
});

describe("what refuses the save first (0.8, 0.10)", () => {
  const known = { adminGroup: "ok", sshGroup: "ok" } as const;

  it("refuses leaving a shared folder with nobody, marking that folder", () => {
    const draft = withAccess(base, EMPTY_PERSON_DRAFT, PHOTOS.uuid, "none");
    expect(
      personProblems({
        base,
        draft,
        changes: personChanges(base, draft),
        self: "other",
        ...known,
      }),
    ).toEqual([{ kind: "lastAccess", uuid: PHOTOS.uuid, folder: "Photos" }]);
  });

  it("refuses taking away the reader's own rights, failing closed when the reader is not known", () => {
    const admin: PersonBase = {
      ...base,
      person: { ...ALEX, groups: ["users", "openmediavault-admin"] },
    };
    const draft = withPowers(admin, EMPTY_PERSON_DRAFT, { admin: false });
    for (const self of ["self", "unknown"] as const) {
      expect(
        personProblems({
          base: admin,
          draft,
          changes: personChanges(admin, draft),
          self,
          ...known,
        }),
      ).toEqual([{ kind: "selfAdmin", self }]);
    }
    expect(
      refusesSelf(admin.person, false, "unknown") &&
        !refusesSelf(admin.person, false, "other"),
    ).toBe(true);
  });

  it("refuses SSH when the NAS has no _ssh group, and a bad email address or description", () => {
    let draft = withPowers(base, EMPTY_PERSON_DRAFT, { ssh: true });
    draft = withEmail(base, draft, "not an address");
    draft = withDescription(base, draft, "a:b");
    expect(
      personProblems({
        base,
        draft,
        changes: personChanges(base, draft),
        self: "other",
        adminGroup: "ok",
        sshGroup: "missing",
      }).map((p) => p.kind),
    ).toEqual(["description", "email", "noGroup"]);
  });
});

describe("the writes, in order (3.8, 0.11)", () => {
  let draft = withAccess(base, EMPTY_PERSON_DRAFT, MUSIC.uuid, "rw");
  draft = withPowers(base, draft, { ssh: true });
  draft = withGroups(base, draft, ["family", "kids"]);
  const changes = personChanges(base, draft);

  it("writes the account once, then each folder", () => {
    const steps = planPersonSteps(changes);
    expect(steps).toEqual([
      { kind: "account" },
      { kind: "access", uuid: MUSIC.uuid, folder: "Music" },
    ]);
    const after = afterPersonStep(draft, { kind: "account" });
    expect(after.groups).toBeNull();
    expect(after.ssh).toBeNull();
    expect(after.access).toEqual(draft.access);
    expect(
      draftEmpty(afterPersonStep(after, steps[1] ?? { kind: "account" })),
    ).toBe(true);
  });

  it("sends every system group as read, the choices, and the shell that follows SSH", () => {
    expect(accountChange(base, draft, changes, ALEX, groups)).toEqual({
      groups: ["users", "sudo", "_ssh", "family", "kids"],
      shell: "/usr/bin/sh",
    });
  });

  it("refuses before writing when a folder changed elsewhere or would be left with nobody", () => {
    const moved = { ...MUSIC, privileges: { privilege: [] } } as SharedFolder;
    expect(
      recheckFolders({ changes, draft, folders: [PHOTOS, moved], shares }),
    ).toEqual({ kind: "folderChanged", folders: [moved] });
    expect(
      recheckFolders({ changes, draft, folders: [PHOTOS], shares }),
    ).toEqual({ kind: "folderGone", folders: ["Music"] });
    expect(
      recheckFolders({ changes, draft, folders: [PHOTOS, MUSIC], shares }),
    ).toBeNull();
    const away = withAccess(base, EMPTY_PERSON_DRAFT, PHOTOS.uuid, "none");
    expect(
      recheckFolders({
        changes: personChanges(base, away),
        draft: away,
        folders: [PHOTOS, MUSIC],
        shares: null,
      }),
    ).toEqual({ kind: "lastAccess", uuids: [PHOTOS.uuid] });
  });
});

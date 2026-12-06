// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  SharedFolder,
  SmbShareRow,
  UserAccount,
  UserGroup,
} from "@omv-webui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import { accessByAccount } from "../users/accessByAccount.ts";
import {
  afterGroupStep,
  draftEmpty,
  EMPTY_GROUP_DRAFT,
  foldersOpenedOn,
  groupChanges,
  groupOpensNow,
  groupProblems,
  groupStepRequest,
  planGroupSteps,
  recheckGroup,
  withFolderChoice,
  withMember,
  type GroupDraft,
} from "./groupDraft.ts";

const folder = (
  name: string,
  n: number,
  entries: { type: "user" | "group"; name: string; perms: number }[],
): SharedFolder =>
  ({
    uuid: `00000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`,
    name,
    reldirpath: `${name}/`,
    comment: "",
    mntentref: "00000000-0000-4000-8000-000000000099",
    privileges: entries.length === 0 ? "" : { privilege: entries },
  }) as SharedFolder;

const USERS = [
  { name: "alex", groups: ["users", "example-team"], comment: "" },
  { name: "robin", groups: ["users"], comment: "" },
  { name: "sam", groups: ["users"], comment: "" },
] as UserAccount[];
const GROUPS = [
  { name: "example-team", members: ["alex"], comment: "The team" },
] as UserGroup[];

/** Photos: the team may read and change, robin read only. Kids: only the team. */
const PHOTOS = folder("Photos", 1, [
  { type: "group", name: "example-team", perms: 7 },
  { type: "user", name: "robin", perms: 5 },
]);
const KIDS = folder("Kids", 2, [
  { type: "group", name: "example-team", perms: 7 },
]);
const FOLDERS = [PHOTOS, KIDS];
const SMB = (f: SharedFolder): SmbShareRow =>
  ({
    uuid: "00000000-0000-4000-8000-0000000000aa",
    sharedfolderref: f.uuid,
    guest: "no",
  }) as SmbShareRow;

const rows = (folders = FOLDERS) =>
  accessByAccount("group", "example-team", folders, USERS, GROUPS);
const idOf = (f: SharedFolder) =>
  rows().find((r) => r.folder.uuid === f.uuid)?.id ?? "";

const draft = (over: Partial<GroupDraft>): GroupDraft => ({
  ...EMPTY_GROUP_DRAFT,
  ...over,
});

describe("withMember (6.2)", () => {
  it("adds and takes out, and is null once back to the stored list", () => {
    const added = withMember(["alex"], ["alex"], "sam", true);
    expect(added).toEqual(["alex", "sam"]);
    expect(withMember(["alex"], added ?? [], "sam", false)).toBeNull();
    expect(withMember(["alex"], ["alex"], "alex", false)).toEqual([]);
  });
});

describe("groupChanges and the count (6.5)", () => {
  it("counts each person, the description and each folder once", () => {
    const access = withFolderChoice(rows(), {}, [idOf(PHOTOS)], "ro");
    const changes = groupChanges(
      ["alex"],
      "The team",
      rows(),
      draft({
        members: ["robin", "sam"],
        description: "Everyone",
        access,
      }),
    );
    expect(changes.added).toEqual(["robin", "sam"]);
    expect(changes.removed).toEqual(["alex"]);
    expect(changes.description).toBe(true);
    expect(changes.folders.map((r) => r.folder.name)).toEqual(["Photos"]);
    expect(changes.count).toBe(5);
  });

  it("is nothing for an empty draft, or a description put back", () => {
    expect(draftEmpty(EMPTY_GROUP_DRAFT)).toBe(true);
    expect(
      groupChanges(
        ["alex"],
        "The team",
        rows(),
        draft({ description: "The team" }),
      ).count,
    ).toBe(0);
  });

  it("drops a folder choice set back to what is stored", () => {
    const set = withFolderChoice(rows(), {}, [idOf(PHOTOS)], "ro");
    expect(withFolderChoice(rows(), set, [idOf(PHOTOS)], "rw")).toEqual({});
  });
});

describe("planGroupSteps (6.5)", () => {
  it("saves the group first, without the people whose main group it is, then each folder", () => {
    const d = draft({
      members: ["alex", "sam"],
      description: "Everyone",
      access: withFolderChoice(rows(), {}, [idOf(PHOTOS)], "ro"),
    });
    const changes = groupChanges(["alex"], "The team", rows(), d);
    const steps = planGroupSteps(d, changes, ["alex"]);
    expect(steps.map((s) => s.kind)).toEqual(["group", "access"]);
    expect(steps[0]).toMatchObject({ members: ["sam"], comment: "Everyone" });
    expect(steps[1]).toMatchObject({ uuid: PHOTOS.uuid, value: "ro" });
  });

  it("sends the description alone with the members as stored, and never the gid", () => {
    const d = draft({ description: "Everyone" });
    const steps = planGroupSteps(
      d,
      groupChanges(["alex"], "The team", rows(), d),
      [],
    );
    const step = steps[0];
    if (step?.kind !== "group") {
      throw new Error("expected the group step");
    }
    expect(step.members).toBeNull();
    const request = groupStepRequest(
      { name: "example-team", comment: "The team", members: ["alex"] },
      step,
    );
    expect(request).toEqual({
      name: "example-team",
      comment: "Everyone",
      members: ["alex"],
    });
    expect(request).not.toHaveProperty("gid");
  });
});

describe("groupProblems (6.5, users 0.10)", () => {
  const noAccessToKids = () => {
    const d = draft({
      access: withFolderChoice(rows(), {}, [idOf(KIDS)], "none"),
    });
    return {
      d,
      steps: planGroupSteps(
        d,
        groupChanges(["alex"], "The team", rows(), d),
        [],
      ),
    };
  };

  it("refuses to leave a folder shared over SMB with nobody", () => {
    const { d, steps } = noAccessToKids();
    expect(groupProblems(d, steps, [SMB(KIDS)])).toEqual([
      { kind: "lastAccess", uuid: KIDS.uuid, folder: "Kids" },
    ]);
    expect(groupProblems(d, steps, [])).toEqual([]);
  });

  it("fails closed when the shares are not read", () => {
    const { d, steps } = noAccessToKids();
    expect(groupProblems(d, steps, null)).toHaveLength(1);
  });

  it("refuses a description with a colon", () => {
    const d = draft({ description: "Home: all" });
    expect(groupProblems(d, [], [])).toEqual([
      expect.objectContaining({ kind: "description" }),
    ]);
  });
});

describe("recheckGroup (6.5, users 0.11)", () => {
  const shown = { members: ["alex"], comment: "The team" };
  const d = draft({
    members: ["alex", "sam"],
    access: withFolderChoice(rows(), {}, [idOf(PHOTOS)], "ro"),
  });
  const steps = planGroupSteps(
    d,
    groupChanges(["alex"], "The team", rows(), d),
    [],
  );
  const openedOn = { [PHOTOS.uuid]: PHOTOS.privileges };
  const base = { steps, shown, openedOn, folders: FOLDERS, shares: [] };

  it("lets the save go on when nothing moved", () => {
    expect(recheckGroup({ ...base, now: shown })).toBeNull();
  });

  it("stops when the group is gone or was changed elsewhere", () => {
    expect(recheckGroup({ ...base, now: null })).toEqual({ kind: "gone" });
    expect(
      recheckGroup({ ...base, now: { members: ["robin"], comment: "x" } }),
    ).toEqual({ kind: "changed" });
  });

  it("stops when a folder is gone or its access was changed elsewhere", () => {
    expect(recheckGroup({ ...base, now: shown, folders: [KIDS] })).toEqual({
      kind: "folderGone",
      folder: "Photos",
    });
    const changed = folder("Photos", 1, [
      { type: "group", name: "example-team", perms: 7 },
    ]);
    expect(
      recheckGroup({ ...base, now: shown, folders: [changed, KIDS] }),
    ).toEqual({ kind: "accessChanged", uuid: PHOTOS.uuid, folder: "Photos" });
  });
});

describe("after each step, and what the picture shows (1.2)", () => {
  it("forgets what a step saved and keeps the rest", () => {
    const d = draft({
      members: ["alex", "sam"],
      access: withFolderChoice(rows(), {}, [idOf(PHOTOS), idOf(KIDS)], "ro"),
      openedOn: {
        [PHOTOS.uuid]: PHOTOS.privileges,
        [KIDS.uuid]: KIDS.privileges,
      },
    });
    const steps = planGroupSteps(
      d,
      groupChanges(["alex"], "The team", rows(), d),
      [],
    );
    let next = d;
    for (const step of steps.slice(0, 2)) {
      next = afterGroupStep(next, step);
    }
    expect(next.members).toBeNull();
    // The folders are saved in natural order: Kids, then Photos.
    expect(Object.keys(next.access)).toEqual([idOf(PHOTOS)]);
    expect(Object.keys(next.openedOn ?? {})).toEqual([PHOTOS.uuid]);
    const last = steps[2];
    if (last === undefined) {
      throw new Error("expected three steps");
    }
    expect(afterGroupStep(next, last).openedOn).toBeNull();
  });

  it("shows a changed folder as not saved yet, and the lists opened on", () => {
    const access = withFolderChoice(rows(), {}, [idOf(PHOTOS)], "ro");
    expect(groupOpensNow(rows(), access)).toEqual([
      { id: idOf(KIDS), name: "Kids", level: "rw", pending: false },
      { id: idOf(PHOTOS), name: "Photos", level: "ro", pending: true },
    ]);
    const kept = foldersOpenedOn(FOLDERS, { [KIDS.uuid]: "" });
    expect(kept.find((f) => f.uuid === KIDS.uuid)?.privileges).toBe("");
    expect(kept.find((f) => f.uuid === PHOTOS.uuid)).toBe(PHOTOS);
  });
});

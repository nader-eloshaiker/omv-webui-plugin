// SPDX-License-Identifier: GPL-3.0-or-later
import { CONTRACT_EXAMPLES } from "@omv-webui/react-api-omv/examples";
import type {
  NfsShareRow,
  SharedFolder,
  SmbSettings,
  SmbShareRow,
  UserAccount,
  UserGroup,
} from "@omv-webui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import { accessModel } from "./accessModel.ts";
import {
  afterStep,
  draftEmpty,
  draftProblems,
  EMPTY_DRAFT,
  folderChanges,
  newNfsEntry,
  owedAfter,
  planSteps,
  recheck,
  runSteps,
  smbChanges,
  smbChoiceOf,
  type FolderBase,
  type FolderDraft,
  type SaveReads,
  type SaveStep,
  type StepStatus,
} from "./folderDraft.ts";
import { reachClient } from "./nfsReach.ts";

const clone = <T>(value: unknown): T => JSON.parse(JSON.stringify(value)) as T;
const USERS = clone<UserAccount[]>(
  CONTRACT_EXAMPLES.userMgmtGetUserList.several.value.data,
);
const GROUPS = clone<UserGroup[]>(
  CONTRACT_EXAMPLES.userMgmtGetGroupList.several.value.data,
);
const FOLDERS = clone<SharedFolder[]>(
  CONTRACT_EXAMPLES.shareMgmtGetList.withAccess.value.data,
);
/** Photos: family and sam Read only, alex Read and write; shared over SMB with guests off. */
const PHOTOS = FOLDERS[1] as SharedFolder;
const SHARE = clone<SmbShareRow[]>(
  CONTRACT_EXAMPLES.smbGetShareList.one.value.data,
)[0] as SmbShareRow;
const NFS = clone<NfsShareRow[]>(
  CONTRACT_EXAMPLES.nfsGetShareList.several.value.data,
);
const SMB_ON = clone<SmbSettings>(CONTRACT_EXAMPLES.smbGetSettings.on.value);

/** Photos's own Linux entries for these tests: the example's two, moved onto it. */
const ENTRIES = NFS.slice(0, 2).map((e) => ({
  ...e,
  sharedfolderref: PHOTOS.uuid,
}));

const model = (privileges = PHOTOS.privileges) =>
  accessModel(USERS, GROUPS, privileges);

const base = (over: Partial<FolderBase> = {}): FolderBase => ({
  folder: PHOTOS,
  model: model(),
  share: SHARE,
  entries: ENTRIES,
  ...over,
});

const draft = (over: Partial<FolderDraft> = {}): FolderDraft => ({
  ...EMPTY_DRAFT,
  ...over,
});

const accessDraft = (choices: Record<string, "rw" | "ro" | "none">) => ({
  choices,
  base: { privileges: PHOTOS.privileges },
});

const reads = (over: Partial<SaveReads> = {}): SaveReads => ({
  folders: FOLDERS,
  shares: [SHARE],
  smbSettings: SMB_ON,
  nfsShares: ENTRIES,
  nfsSettings: { enable: true, versions: ["4"] },
  ...over,
});

describe("what is changed (3.7)", () => {
  it("counts each access row, each Windows and Mac row and each Linux entry", () => {
    const d = draft({
      description: "Holiday pictures",
      access: accessDraft({ "user:robin": "ro", "user:sam": "rw" }),
      smb: {
        ...smbChoiceOf(SHARE),
        browseable: !SHARE.browseable,
        readonly: true,
      },
      nfs: {
        removed: [ENTRIES[0]?.uuid ?? ""],
        access: { [ENTRIES[1]?.uuid ?? ""]: "rw" },
        added: [newNfsEntry("new-1", "192.0.2.0/24")],
      },
    });
    const changes = folderChanges(base(), d);
    expect(changes.description).toBe(true);
    expect(changes.access.map((r) => r.name).sort()).toEqual(["robin", "sam"]);
    expect(changes.smb).toEqual(["browseable", "readonly"]);
    expect(changes.nfs.removed).toHaveLength(1);
    expect(changes.nfs.access).toHaveLength(1);
    expect(changes.nfs.added).toHaveLength(1);
    expect(changes.count).toBe(1 + 2 + 2 + 3);
  });

  it("does not count a choice put back to what is stored", () => {
    const d = draft({
      description: PHOTOS.comment,
      smb: smbChoiceOf(SHARE),
      nfs: {
        removed: [],
        access: { [ENTRIES[1]?.uuid ?? ""]: "ro" },
        added: [],
      },
    });
    expect(folderChanges(base(), d).count).toBe(0);
  });

  it("says stopping the share as one change, whatever else the rows hold", () => {
    expect(
      smbChanges(SHARE, {
        ...smbChoiceOf(SHARE),
        shared: false,
        readonly: true,
      }),
    ).toEqual(["stop"]);
    expect(
      smbChanges(undefined, { ...smbChoiceOf(undefined), shared: true }),
    ).toEqual(["on"]);
    expect(smbChanges(undefined, smbChoiceOf(undefined))).toEqual([]);
  });

  it("forgets a share turned off in the classic interface as a stop", () => {
    const off = { ...SHARE, enable: false };
    expect(smbChanges(off, { ...smbChoiceOf(off), forget: true })).toEqual([
      "stop",
    ]);
    expect(smbChanges(off, { ...smbChoiceOf(off), shared: true })).toEqual([
      "on",
    ]);
  });

  it("tells an empty draft from one that holds anything", () => {
    expect(draftEmpty(EMPTY_DRAFT)).toBe(true);
    expect(draftEmpty(draft({ description: "" }))).toBe(false);
    expect(draftEmpty(draft({ smbOnOwed: true }))).toBe(false);
  });
});

describe("checked across the page before anything is read (0.9, 7.3)", () => {
  const problems = (
    d: FolderDraft,
    over: Partial<FolderBase> = {},
    smbOn = true,
  ) => {
    const b = base(over);
    return draftProblems({
      base: b,
      draft: d,
      changes: folderChanges(b, d),
      smbOn,
      hostname: "nas",
      homeNetwork: "192.0.2.0/24",
      folderOk: true,
    }).map((p) => p.kind);
  };
  const nobody = {
    "group:family": "none",
    "user:alex": "none",
    "user:sam": "none",
  } as const;

  it("refuses taking everyone's access away while it is shared, guest access off", () => {
    expect(problems(draft({ access: accessDraft(nobody) }))).toEqual([
      "nobody",
    ]);
  });

  it("never grants access: it refuses sharing a folder nobody may open", () => {
    const empty = {
      ...PHOTOS,
      privileges: "" as unknown as SharedFolder["privileges"],
    };
    const d = draft({ smb: { ...smbChoiceOf(undefined), shared: true } });
    expect(
      problems(d, {
        folder: empty,
        model: model(empty.privileges),
        share: undefined,
      }),
    ).toEqual(["nobody"]);
    // With guest access on, guests may open it: not refused.
    expect(
      problems(
        draft({
          smb: { ...smbChoiceOf(undefined), shared: true, guest: "allow" },
        }),
        { folder: empty, model: model(empty.privileges), share: undefined },
      ),
    ).toEqual([]);
  });

  it("does not hold a description or a Linux change back for a folder nobody may open", () => {
    const empty = {
      ...PHOTOS,
      privileges: "" as unknown as SharedFolder["privileges"],
    };
    expect(
      problems(draft({ description: "x" }), {
        folder: empty,
        model: model(empty.privileges),
      }),
    ).toEqual([]);
  });

  it("allows taking everyone's access away together with stopping the share", () => {
    const d = draft({
      access: accessDraft(nobody),
      smb: { ...smbChoiceOf(SHARE), shared: false },
    });
    expect(problems(d)).toEqual([]);
  });

  it("refuses a description over 255 characters and recycle days out of range", () => {
    expect(problems(draft({ description: "x".repeat(256) }))).toEqual([
      "description",
    ]);
    expect(
      problems(
        draft({
          smb: { ...smbChoiceOf(SHARE), recycle: { on: true, days: "9999" } },
        }),
      ),
    ).toEqual(["recycleDays"]);
  });

  it("refuses turning Windows and Mac sharing on with a name over 15 characters", () => {
    const d = draft({
      smb: { ...smbChoiceOf(undefined), shared: true, guest: "allow" },
    });
    const b = base({ share: undefined });
    expect(
      draftProblems({
        base: b,
        draft: d,
        changes: folderChanges(b, d),
        smbOn: false,
        hostname: "a-very-long-nas-name",
        homeNetwork: null,
        folderOk: true,
      }).map((p) => p.kind),
    ).toEqual(["hostTooLong"]);
  });

  it("refuses a new Linux entry with no address, no home network, or one already let in", () => {
    const d = (entry: Partial<ReturnType<typeof newNfsEntry>>) =>
      draft({
        nfs: {
          removed: [],
          access: {},
          added: [{ ...newNfsEntry("new-1", "192.0.2.0/24"), ...entry }],
        },
      });
    expect(problems(d({ reach: "one", text: "" }))).toEqual(["nfsAddress"]);
    expect(problems(d({ reach: "one", text: "192.0.2.10" }))).toEqual([
      "nfsDuplicate",
    ]);
    expect(problems(d({ reach: "home" }))).toEqual(["nfsDuplicate"]);
    expect(problems(d({ reach: "any" }))).toEqual([]);
    const b = base();
    expect(
      draftProblems({
        base: b,
        draft: d({ reach: "home" }),
        changes: folderChanges(b, d({ reach: "home" })),
        smbOn: true,
        hostname: "nas",
        homeNetwork: null,
        folderOk: true,
      }).map((p) => p.kind),
    ).toEqual(["nfsHome"]);
  });

  it("lets in again a computer whose entry is removed in the same save", () => {
    const d = draft({
      nfs: {
        removed: [ENTRIES[0]?.uuid ?? ""],
        access: {},
        added: [{ ...newNfsEntry("new-1", null), text: "192.0.2.10" }],
      },
    });
    expect(problems(d)).toEqual([]);
  });

  it("starts a new entry on the NAS's own network when it is known (7.4)", () => {
    expect(newNfsEntry("new-1", "192.0.2.0/24").reach).toBe("home");
    expect(newNfsEntry("new-1", null).reach).toBe("one");
    expect(reachClient({ reach: "home", text: "" }, "192.0.2.0/24")).toBe(
      "192.0.2.0/24",
    );
    expect(reachClient({ reach: "any", text: "" }, null)).toBe("*");
  });
});

describe("the writes, in order (3.7)", () => {
  it("writes the description, access, Windows and Mac, then Linux", () => {
    const d = draft({
      description: "Holiday pictures",
      access: accessDraft({ "user:robin": "ro" }),
      smb: { ...smbChoiceOf(SHARE), readonly: true },
      nfs: {
        removed: [ENTRIES[0]?.uuid ?? ""],
        access: { [ENTRIES[1]?.uuid ?? ""]: "rw" },
        added: [{ ...newNfsEntry("new-1", null), reach: "any" }],
      },
    });
    const b = base();
    const steps = planSteps({
      base: b,
      draft: d,
      changes: folderChanges(b, d),
      smbOn: true,
      nfsOn: true,
      homeNetwork: null,
    });
    expect(steps.map((s) => s.kind)).toEqual([
      "description",
      "access",
      "smbShare",
      "nfsRemove",
      "nfsAccess",
      "nfsAdd",
    ]);
    const access = steps[1];
    expect(access?.kind === "access" ? access.list : []).toContainEqual({
      type: "user",
      name: "robin",
      perms: 5,
    });
  });

  it("turns sharing on for the NAS right after the share or the entry that needs it", () => {
    const d = draft({
      smb: { ...smbChoiceOf(undefined), shared: true },
      nfs: {
        removed: [],
        access: {},
        added: [{ ...newNfsEntry("new-1", null), reach: "any" }],
      },
    });
    const b = base({ share: undefined, entries: [] });
    const steps = planSteps({
      base: b,
      draft: d,
      changes: folderChanges(b, d),
      smbOn: false,
      nfsOn: false,
      homeNetwork: null,
    });
    expect(steps.map((s) => s.kind)).toEqual([
      "smbShare",
      "smbOn",
      "nfsAdd",
      "nfsOn",
    ]);
  });

  it("stops the share with SMB.deleteShare, and never turns sharing on for it", () => {
    const d = draft({ smb: { ...smbChoiceOf(SHARE), shared: false } });
    const b = base();
    expect(
      planSteps({
        base: b,
        draft: d,
        changes: folderChanges(b, d),
        smbOn: false,
        nfsOn: true,
        homeNetwork: null,
      }),
    ).toEqual([{ kind: "smbStop", shareUuid: SHARE.uuid }]);
  });

  it("plans only what is owed after a failure: the switch for the NAS", () => {
    const d = draft({ smbOnOwed: true });
    const b = base();
    expect(
      planSteps({
        base: b,
        draft: d,
        changes: folderChanges(b, d),
        smbOn: false,
        nfsOn: true,
        homeNetwork: null,
      }).map((s) => s.kind),
    ).toEqual(["smbOn"]);
  });
});

describe("read again just before the writes (0.10)", () => {
  const steps: SaveStep[] = [
    { kind: "access", list: [{ type: "user", name: "alex", perms: 7 }] },
  ];
  const check = (now: SaveReads, s: readonly SaveStep[] = steps) =>
    recheck({
      before: base(),
      openedOn: PHOTOS.privileges,
      steps: s,
      now,
      hostname: "nas",
      folderOk: true,
      homeNetwork: null,
    });

  it("passes when nothing changed", () => {
    expect(check(reads())).toBeNull();
  });

  it("stops when the folder is gone, or moved", () => {
    expect(check(reads({ folders: [] }))).toEqual({ kind: "gone" });
    expect(
      check(
        reads({
          folders: FOLDERS.map((f) =>
            f.uuid === PHOTOS.uuid ? { ...f, reldirpath: "Elsewhere/" } : f,
          ),
        }),
      ),
    ).toEqual({ kind: "changed" });
  });

  it("stops when access was changed elsewhere, with what it is now", () => {
    const now: SharedFolder["privileges"] = {
      privilege: [{ type: "user", name: "robin", perms: 7 }],
    };
    const refusal = check(
      reads({
        folders: FOLDERS.map((f) =>
          f.uuid === PHOTOS.uuid ? { ...f, privileges: now } : f,
        ),
      }),
    );
    expect(refusal).toEqual({ kind: "accessChanged", now });
  });

  it("stops when the list now lets nobody in while it is shared (0.9)", () => {
    expect(check(reads(), [{ kind: "access", list: [] }])).toEqual({
      kind: "nobody",
    });
    // Not when the same save stops the share.
    expect(
      check(reads(), [
        { kind: "access", list: [] },
        { kind: "smbStop", shareUuid: SHARE.uuid },
      ]),
    ).toBeNull();
  });

  it("stops when the share or an entry was changed elsewhere", () => {
    expect(
      check(reads({ shares: [] }), [
        { kind: "smbStop", shareUuid: SHARE.uuid },
      ]),
    ).toEqual({ kind: "changed" });
    expect(
      check(reads({ nfsShares: [] }), [
        {
          kind: "nfsAccess",
          uuid: ENTRIES[0]?.uuid ?? "",
          client: "192.0.2.10",
          access: "ro",
        },
      ]),
    ).toEqual({ kind: "changed" });
  });

  it("refuses a computer let in meanwhile, and NFS with no version to turn on", () => {
    expect(
      check(reads(), [
        { kind: "nfsAdd", key: "new-1", client: "192.0.2.10", access: "ro" },
      ]),
    ).toEqual({
      kind: "nfs",
      refusal: { kind: "duplicate", client: "192.0.2.10" },
    });
    expect(
      check(reads({ nfsSettings: { enable: false, versions: [] } }), [
        { kind: "nfsAdd", key: "new-1", client: "*", access: "ro" },
        { kind: "nfsOn" },
      ]),
    ).toEqual({ kind: "nfs", refusal: { kind: "noVersions" } });
  });
});

describe("running the steps (3.7)", () => {
  const steps: SaveStep[] = [
    { kind: "description", comment: "x" },
    { kind: "access", list: [] },
    { kind: "smbOn" },
  ];

  it("writes one after another and says each state", async () => {
    const seen: string[] = [];
    const result = await runSteps(
      steps,
      (step) => {
        seen.push(`write ${step.kind}`);
        return Promise.resolve();
      },
      (i, status) => seen.push(`${String(i)} ${status}`),
    );
    expect(result).toEqual({ failedAt: null });
    expect(seen).toEqual([
      "0 running",
      "write description",
      "0 done",
      "1 running",
      "write access",
      "1 done",
      "2 running",
      "write smbOn",
      "2 done",
    ]);
  });

  it("stops at a failure and tries nothing after it", async () => {
    const statuses: StepStatus[] = ["waiting", "waiting", "waiting"];
    const error = new Error("refused");
    const result = await runSteps(
      steps,
      (step) =>
        step.kind === "access" ? Promise.reject(error) : Promise.resolve(),
      (i, status) => {
        statuses[i] = status;
      },
    );
    expect(result).toEqual({ failedAt: 1, error });
    expect(statuses).toEqual(["done", "failed", "waiting"]);
  });

  it("takes each written part out of the draft, so Try again starts at the failed write", () => {
    let d = draft({
      description: "x",
      access: accessDraft({ "user:robin": "ro" }),
      smb: { ...smbChoiceOf(undefined), shared: true },
    });
    d = afterStep(d, { kind: "description", comment: "x" });
    expect(d.description).toBeNull();
    expect(Object.keys(d.access.choices)).toEqual(["user:robin"]);
    d = afterStep(d, { kind: "access", list: [] });
    d = afterStep(d, {
      kind: "smbShare",
      shareUuid: null,
      choice: smbChoiceOf(undefined),
    });
    // The share is saved and turning sharing on for the NAS failed: that alone is still to do.
    d = owedAfter(
      d,
      [
        { kind: "smbShare", shareUuid: null, choice: smbChoiceOf(undefined) },
        { kind: "smbOn" },
      ],
      1,
    );
    expect(d).toEqual({ ...EMPTY_DRAFT, smbOnOwed: true });
    d = afterStep(d, { kind: "smbOn" });
    expect(draftEmpty(d)).toBe(true);
  });

  it("takes a Linux entry out by its own key or uuid only", () => {
    const d = draft({
      nfs: {
        removed: ["a", "b"],
        access: { c: "rw", d: "ro" },
        added: [newNfsEntry("new-1", null), newNfsEntry("new-2", null)],
      },
    });
    const after = afterStep(
      afterStep(afterStep(d, { kind: "nfsRemove", uuid: "a", client: "x" }), {
        kind: "nfsAccess",
        uuid: "c",
        client: "x",
        access: "rw",
      }),
      { kind: "nfsAdd", key: "new-2", client: "*", access: "ro" },
    );
    expect(after.nfs).toEqual({
      removed: ["b"],
      access: { d: "ro" },
      added: [newNfsEntry("new-1", null)],
    });
  });
});

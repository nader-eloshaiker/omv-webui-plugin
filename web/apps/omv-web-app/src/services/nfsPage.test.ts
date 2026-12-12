// SPDX-License-Identifier: GPL-3.0-or-later
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import type {
  NfsShare,
  SharedFolder,
} from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import { nfsEntry } from "../test/nfsAnswers.ts";
import {
  addRefusal,
  afterNfsStep,
  anyComputerNames,
  EMPTY_NFS_DRAFT,
  firstFolderChoice,
  lastOfFolder,
  nextAddedKey,
  nfsDraftEmpty,
  nfsFolderChoices,
  nfsGroups,
  nfsPageChanges,
  nfsPageProblems,
  nfsPageRecheck,
  nfsPageSteps,
  sharedNames,
  type NfsAddedEntry,
  type NfsPageDraft,
} from "./nfsPage.ts";

const BASE = CONTRACT_EXAMPLES.shareMgmtGetList.populated.value
  .data[0] as SharedFolder;
const folder = (n: number, name: string, over: Partial<SharedFolder> = {}) =>
  ({
    ...BASE,
    uuid: `00000000-0000-4000-8000-${(0x200 + n).toString(16).padStart(12, "0")}`,
    name,
    reldirpath: `${name}/`,
    status: "OK",
    ...over,
  }) as SharedFolder;
const MEDIA = folder(1, "Media");
const PHOTOS = folder(2, "Photos");
const SPACED = folder(3, "Holiday", { reldirpath: "Holiday Photos/" });
const FOLDERS = [MEDIA, PHOTOS, SPACED];
const HOME = "192.0.2.0/24";

const ONE = nfsEntry(1, MEDIA.uuid, "Media", {
  client: "192.0.2.10",
  options: "rw",
});
const NET = nfsEntry(2, MEDIA.uuid, "Media", { client: HOME, options: "ro" });
const ANY = nfsEntry(3, PHOTOS.uuid, "Photos", { client: "*", options: "ro" });
const SHARES = [ONE, NET, ANY];

const added = (
  key: string,
  folderUuid: string,
  over: Partial<NfsAddedEntry> = {},
): NfsAddedEntry => ({
  key,
  folderUuid,
  reach: "one",
  text: "192.0.2.20",
  access: "ro",
  ...over,
});
const draft = (over: Partial<NfsPageDraft>): NfsPageDraft => ({
  ...EMPTY_NFS_DRAFT,
  ...over,
});

describe("the draft against what was read", () => {
  it("counts the switch, each removal, access change and addition", () => {
    const changes = nfsPageChanges({ enable: true }, SHARES, {
      enable: false,
      removed: [ANY.uuid],
      access: { [ONE.uuid]: "ro", [NET.uuid]: "ro" },
      added: [added("new-1", PHOTOS.uuid)],
    });
    expect(changes.enable).toBe(false);
    expect(changes.removed.map((e) => e.uuid)).toEqual([ANY.uuid]);
    // NET is already Read-only: no change.
    expect(changes.access).toEqual([{ entry: ONE, access: "ro" }]);
    expect(changes.count).toBe(4);
  });

  it("is no change when the switch is back as stored", () => {
    expect(
      nfsPageChanges({ enable: true }, SHARES, draft({ enable: true })).count,
    ).toBe(0);
    expect(nfsDraftEmpty(EMPTY_NFS_DRAFT)).toBe(true);
    expect(nfsDraftEmpty(draft({ removed: [ONE.uuid] }))).toBe(false);
  });

  it("gives each new entry a free key", () => {
    expect(nextAddedKey([])).toBe("new-1");
    expect(
      nextAddedKey([added("new-1", MEDIA.uuid), added("new-3", MEDIA.uuid)]),
    ).toBe("new-2");
  });
});

describe("the list grouped by folder", () => {
  it("groups by folder by name, a deleted folder first, with the new entries", () => {
    const gone = nfsEntry(4, "gone-uuid", "Old");
    const groups = nfsGroups([...SHARES, gone], FOLDERS, [
      added("new-1", SPACED.uuid),
    ]);
    expect(groups.map((g) => [g.name, g.gone])).toEqual([
      ["Old", true],
      ["Holiday", false],
      ["Media", false],
      ["Photos", false],
    ]);
    expect(groups[2]?.entries).toEqual([ONE, NET]);
    expect(groups[1]?.added.map((a) => a.key)).toEqual(["new-1"]);
  });

  it("names the folders shared, and those any computer can open", () => {
    expect(sharedNames(SHARES, FOLDERS)).toEqual(["Media", "Photos"]);
    expect(anyComputerNames(SHARES, FOLDERS)).toEqual(["Photos"]);
  });

  it("says when a removal leaves a folder not shared", () => {
    expect(lastOfFolder(ANY, SHARES, draft({ removed: [ANY.uuid] }))).toBe(
      true,
    );
    expect(lastOfFolder(ONE, SHARES, draft({ removed: [ONE.uuid] }))).toBe(
      false,
    );
    expect(
      lastOfFolder(
        ANY,
        SHARES,
        draft({ removed: [ANY.uuid], added: [added("new-1", PHOTOS.uuid)] }),
      ),
    ).toBe(false);
  });
});

describe("Share a folder… (0.10)", () => {
  it("offers every folder by name, the refused ones with the reason", () => {
    const choices = nfsFolderChoices([PHOTOS, SPACED, MEDIA]);
    expect(choices.map((c) => [c.folder.name, c.refusal])).toEqual([
      ["Holiday", "pathSpace"],
      ["Media", null],
      ["Photos", null],
    ]);
    // Starts on the first folder that can be shared and is not shared yet.
    expect(firstFolderChoice(choices, [ONE], [])).toBe(PHOTOS.uuid);
    expect(firstFolderChoice(choices, SHARES, [])).toBe(MEDIA.uuid);
  });

  it("refuses a computer the folder already lets in, also one added on the page", () => {
    const base = { folder: MEDIA, homeNetwork: HOME, shares: SHARES };
    expect(
      addRefusal({
        ...base,
        answer: { reach: "home", text: "" },
        draft: EMPTY_NFS_DRAFT,
      }),
    ).toEqual({ refusal: { kind: "duplicate", client: HOME } });
    // Removed on the page: free again.
    expect(
      addRefusal({
        ...base,
        answer: { reach: "home", text: "" },
        draft: draft({ removed: [NET.uuid] }),
      }),
    ).toEqual({ client: HOME });
    expect(
      addRefusal({
        ...base,
        answer: { reach: "one", text: "192.0.2.20" },
        draft: draft({ added: [added("new-1", MEDIA.uuid)] }),
      }),
    ).toEqual({ refusal: { kind: "duplicate", client: "192.0.2.20" } });
  });

  it("refuses a bad address, an unknown home network and a refused folder", () => {
    const base = { shares: [], draft: EMPTY_NFS_DRAFT };
    expect(
      addRefusal({
        ...base,
        folder: MEDIA,
        homeNetwork: HOME,
        answer: { reach: "one", text: "192.0.2.300" },
      }),
    ).toEqual({ refusal: { kind: "address" } });
    expect(
      addRefusal({
        ...base,
        folder: MEDIA,
        homeNetwork: null,
        answer: { reach: "home", text: "" },
      }),
    ).toEqual({ refusal: { kind: "home" } });
    expect(
      addRefusal({
        ...base,
        folder: SPACED,
        homeNetwork: HOME,
        answer: { reach: "any", text: "" },
      }),
    ).toEqual({ refusal: { kind: "folder", refusal: "pathSpace" } });
  });
});

describe("the save (2.4, 0.10, 0.11)", () => {
  it("turns off first, then removes, changes and adds", () => {
    const changes = nfsPageChanges({ enable: true }, SHARES, {
      enable: false,
      removed: [ANY.uuid],
      access: { [ONE.uuid]: "ro" },
      added: [added("new-1", PHOTOS.uuid)],
    });
    expect(nfsPageSteps(changes, HOME).map((s) => s.kind)).toEqual([
      "settings",
      "remove",
      "access",
      "add",
    ]);
  });

  it("turns on last, after the new entries", () => {
    const changes = nfsPageChanges({ enable: false }, [], {
      ...EMPTY_NFS_DRAFT,
      enable: true,
      added: [added("new-1", PHOTOS.uuid, { reach: "home" })],
    });
    expect(nfsPageSteps(changes, HOME)).toEqual([
      {
        kind: "add",
        key: "new-1",
        client: HOME,
        folderUuid: PHOTOS.uuid,
        access: "ro",
      },
      { kind: "settings", enable: true },
    ]);
  });

  it("takes each written part out of the draft", () => {
    const start = draft({
      enable: false,
      removed: [ANY.uuid],
      access: { [ONE.uuid]: "ro" },
      added: [added("new-1", PHOTOS.uuid)],
    });
    const after = [
      { kind: "settings", enable: false } as const,
      {
        kind: "remove",
        uuid: ANY.uuid,
        client: "*",
        folderUuid: PHOTOS.uuid,
      } as const,
      {
        kind: "access",
        uuid: ONE.uuid,
        client: ONE.client,
        folderUuid: MEDIA.uuid,
        access: "ro",
      } as const,
      {
        kind: "add",
        key: "new-1",
        client: "192.0.2.20",
        folderUuid: PHOTOS.uuid,
        access: "ro",
      } as const,
    ].reduce(afterNfsStep, start);
    expect(after).toEqual(EMPTY_NFS_DRAFT);
  });

  it("refuses to turn on with no version, and an addition a check refuses", () => {
    const d = draft({
      enable: true,
      added: [
        added("new-1", MEDIA.uuid, { text: "192.0.2.10" }),
        added("new-2", "gone-uuid"),
      ],
    });
    const changes = nfsPageChanges({ enable: false }, SHARES, d);
    expect(
      nfsPageProblems({
        changes,
        draft: d,
        settings: { versions: [] },
        shares: SHARES,
        folders: FOLDERS,
        homeNetwork: HOME,
      }),
    ).toEqual([
      { kind: "noVersions" },
      {
        kind: "added",
        key: "new-1",
        folderUuid: MEDIA.uuid,
        refusal: { kind: "duplicate", client: "192.0.2.10" },
      },
      { kind: "gone", key: "new-2", folderUuid: "gone-uuid" },
    ]);
  });

  it("checks again on fresh reads: an entry changed in another place, or no version any more", () => {
    const steps = nfsPageSteps(
      nfsPageChanges({ enable: false }, SHARES, {
        enable: true,
        removed: [ONE.uuid],
        access: {},
        added: [],
      }),
      HOME,
    );
    const fresh = {
      folders: FOLDERS,
      shares: SHARES as NfsShare[],
      settings: { enable: false, versions: ["3"] },
    };
    expect(nfsPageRecheck(steps, fresh)).toBeNull();
    expect(
      nfsPageRecheck(steps, {
        ...fresh,
        shares: [{ ...ONE, client: "192.0.2.11" }] as NfsShare[],
      }),
    ).toEqual({ kind: "changed" });
    expect(
      nfsPageRecheck(steps, {
        ...fresh,
        settings: { enable: false, versions: [] },
      }),
    ).toEqual({ kind: "noVersions" });
  });

  it("checks a new entry again against what is stored now", () => {
    const steps = nfsPageSteps(
      nfsPageChanges({ enable: true }, [], {
        ...EMPTY_NFS_DRAFT,
        added: [added("new-1", MEDIA.uuid, { text: "192.0.2.10" })],
      }),
      HOME,
    );
    const fresh = {
      folders: FOLDERS,
      settings: { enable: true, versions: ["3"] },
    };
    expect(nfsPageRecheck(steps, { ...fresh, shares: [] })).toBeNull();
    // Let in from another place since the page read the list.
    expect(
      nfsPageRecheck(steps, { ...fresh, shares: [ONE] as NfsShare[] }),
    ).toMatchObject({ kind: "added", key: "new-1" });
  });
});

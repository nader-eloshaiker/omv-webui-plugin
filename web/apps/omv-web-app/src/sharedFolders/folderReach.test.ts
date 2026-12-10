// SPDX-License-Identifier: GPL-3.0-or-later
// sharedFolders/folderReach.ts: the answer of 3.1 and the reach picture's props (redesign-shares 1).
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import type {
  NfsShareRow,
  SharedFolderPrivileges,
  SmbShareRow,
  UserAccount,
  UserGroup,
} from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import { accessModel } from "./accessModel.ts";
import {
  answerStatus,
  breakOf,
  folderAnswer,
  initials,
  linuxReach,
  nfsWay,
  reachProps,
  smbWay,
  whoCanOpen,
  type ReachModel,
  type ReachWords,
} from "./folderReach.ts";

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
const SHARE = clone<SmbShareRow[]>(
  CONTRACT_EXAMPLES.smbGetShareList.one.value.data,
)[0] as SmbShareRow;
const NFS = clone<NfsShareRow[]>(
  CONTRACT_EXAMPLES.nfsGetShareList.several.value.data,
);
const [ONE, NETWORK, ANY] = NFS as [NfsShareRow, NfsShareRow, NfsShareRow];
const MODEL = accessModel(USERS, GROUPS, PHOTOS);

const answer = (over: Partial<Parameters<typeof folderAnswer>[0]> = {}) =>
  folderAnswer({
    state: { pill: "ok" },
    todo: null,
    share: SHARE,
    smb: { kind: "on" },
    privileges: PHOTOS,
    model: MODEL,
    entries: [],
    ...over,
  });

describe("who can open it", () => {
  it("counts people through their groups, never the web administrator", () => {
    const who = whoCanOpen(MODEL);
    // alex changes files; sam reads; robin is not in family and has no entry.
    expect(who.names).toContain("alex");
    expect(who.names).toContain("sam");
    expect(who.names).not.toContain("robin");
    expect(who.names).not.toContain("example-admin");
    expect(who.change).toBe(1);
    expect(who.read).toBe(who.names.length - 1);
  });

  it("follows the draft's choices", () => {
    const who = whoCanOpen(MODEL, { "user:robin": "rw" });
    expect(who.names).toContain("robin");
    expect(who.change).toBe(2);
  });
});

describe("Linux computers (3.1)", () => {
  it("names one network or one computer, and says several or any in words", () => {
    expect(linuxReach([])).toBeNull();
    expect(linuxReach([NETWORK])).toEqual({
      kind: "network",
      value: "192.0.2.0/24",
    });
    expect(linuxReach([ONE])).toEqual({ kind: "one", value: "192.0.2.10" });
    expect(linuxReach([ANY])).toEqual({ kind: "any" });
    expect(linuxReach([ONE, NETWORK])).toEqual({ kind: "several" });
  });
});

describe("the answer (3.1)", () => {
  it("is OK and says who, when Windows and Mac computers can open it", () => {
    const a = answer({ entries: [NETWORK] });
    expect(a).toMatchObject({
      kind: "shared",
      linux: { kind: "network", value: "192.0.2.0/24" },
    });
    expect(answerStatus(a)).toBe("ok");
  });

  it("says guest access before anything about people", () => {
    expect(answer({ share: { ...SHARE, guest: "allow" } }).kind).toBe("guests");
  });

  it("warns when it is shared and nobody may open it", () => {
    const a = answer({
      privileges: NONE,
      model: accessModel(USERS, GROUPS, NONE),
    });
    expect(a.kind).toBe("nobody");
    expect(answerStatus(a)).toBe("warning");
  });

  it("is critical when sharing is on and not running, and unknown when off for the NAS", () => {
    expect(answerStatus(answer({ smb: { kind: "down" } }))).toBe("critical");
    const off = answer({ smb: { kind: "off" } });
    expect(off).toEqual({ kind: "smbOff", linux: null });
    expect(answerStatus(off)).toBe("unknown");
  });

  it("says not shared yet, or Linux only, without a share", () => {
    expect(answer({ share: undefined }).kind).toBe("notShared");
    expect(answer({ share: { ...SHARE, enable: false } }).kind).toBe(
      "notShared",
    );
    expect(answer({ share: undefined, entries: [ANY] })).toEqual({
      kind: "linuxOnly",
      linux: { kind: "any" },
    });
  });

  it("says why no computer can open a folder that cannot be reached", () => {
    const notMounted = answer({
      state: { pill: "critical", reason: "fsNotMounted" },
      todo: "notMounted",
    });
    expect(notMounted).toEqual({ kind: "broken", cause: "notMounted" });
    expect(breakOf(notMounted)).toBe("notMounted");
    expect(
      answer({ state: { pill: "critical", reason: "ENOENT" }, todo: null }),
    ).toEqual({ kind: "broken", cause: "missing" });
    expect(answer({ state: { pill: "unknown", code: "EFUTURE" } })).toEqual({
      kind: "unknown",
      code: "EFUTURE",
    });
  });
});

describe("the ways in", () => {
  it("draws each way's state, pending until applied", () => {
    expect(smbWay(SHARE, { kind: "on" }, false)).toBe("on");
    expect(smbWay(SHARE, { kind: "on" }, true)).toBe("pending");
    expect(smbWay(SHARE, { kind: "off" }, false)).toBe("nasOff");
    expect(smbWay(SHARE, { kind: "down" }, false)).toBe("notRunning");
    expect(smbWay(undefined, { kind: "on" }, false)).toBe("off");
    expect(nfsWay(0, true, false)).toBe("off");
    expect(nfsWay(2, false, false)).toBe("nasOff");
    expect(nfsWay(2, true, true)).toBe("pending");
  });
});

describe("the picture's props", () => {
  const words: ReachWords = {
    free: (free) => `${free} free`,
    freeUnknown: "free space unknown",
    noComputer: "No computer can open it",
    smb: "Windows and Mac",
    nfs: "Linux",
    notShared: "Not shared",
    notApplied: "Not applied yet",
    offForNas: ["Off for", "the NAS"],
    notRunning: ["Not", "running"],
    breaks: {
      notMounted: ["Not", "mounted"],
      gone: ["Gone"],
      missing: ["Missing"],
      file: ["A file"],
    },
    people: (n) => `${String(n)} people`,
    peopleLine: (change, read) =>
      `${String(change)} change, ${String(read)} read`,
    anyone: "Anyone",
    nobodyYet: "Nobody yet",
    nobody: "Nobody",
    onYourNetwork: "on your network",
    andAnyone: "and anyone on your network",
  };
  const m = (over: Partial<ReachModel> = {}): ReachModel => ({
    storage: { name: "Data", free: "1.4 TiB" },
    folder: "Photos",
    smb: "on",
    nfs: "off",
    who: { names: ["alex", "sam"], change: 1, read: 1 },
    guest: false,
    broken: null,
    accessPending: false,
    ...over,
  });

  it("names the people, two letters each, with who changes and who reads", () => {
    const p = reachProps(m(), words);
    expect(p.people.avatars).toEqual([
      { id: "alex", initials: "al" },
      { id: "sam", initials: "sa" },
    ]);
    expect(p.people.label).toBe("2 people");
    expect(p.people.line).toBe("1 change, 1 read");
    expect(p.folder.line).toBeUndefined();
    expect(initials("ש")).toBe("ש");
  });

  it("says the people are read only once they have answered, so only later additions pop in", () => {
    expect(reachProps(m({ who: null }), words).peopleRead).toBe(false);
    expect(reachProps(m(), words).peopleRead).toBe(true);
    expect(
      reachProps(m({ who: { names: [], change: 0, read: 0 } }), words)
        .peopleRead,
    ).toBe(true);
  });

  it("marks nobody with the warning ring only where Windows and Mac could open it", () => {
    const empty = { names: [], change: 0, read: 0 };
    expect(reachProps(m({ who: empty }), words).people).toMatchObject({
      label: "Nobody yet",
      nobody: true,
    });
    expect(
      reachProps(m({ who: empty, smb: "off", nfs: "on" }), words).people,
    ).toMatchObject({ label: "Nobody", nobody: false });
    expect(
      reachProps(m({ who: empty, guest: true }), words).people,
    ).toMatchObject({
      label: "Anyone",
      line: "on your network",
      nobody: false,
    });
  });

  it("says no computer can open it when no way is used, and draws a break", () => {
    const p = reachProps(m({ smb: "off", broken: "gone" }), words);
    expect(p.folder.line).toBe("No computer can open it");
    expect(p.storage.state).toBe("gone");
    expect(p.folderBreak).toEqual(["Gone"]);
  });

  it("says files pass the Windows and Mac way only while it is shared and running", () => {
    expect(reachProps(m(), words).smb.flowing).toBe(true);
    for (const smb of ["off", "nasOff", "notRunning", "pending"] as const) {
      expect(reachProps(m({ smb }), words).smb.flowing).toBe(false);
    }
    expect(reachProps(m({ nfs: "on" }), words).nfs.flowing).toBeUndefined();
  });

  it("puts not applied under a pending way and under pending access", () => {
    const p = reachProps(m({ smb: "pending", accessPending: true }), words);
    expect(p.smb).toMatchObject({ state: "pending", line: "Not applied yet" });
    expect(p.people).toMatchObject({ pending: true, line: "Not applied yet" });
  });
});

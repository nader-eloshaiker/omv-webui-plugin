// SPDX-License-Identifier: GPL-3.0-or-later
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import type {
  ConfiguredFilesystem,
  SharedFolder,
  SharedFolderPrivilege,
  SharedFolderPrivileges,
  SmbShareRow,
  UserAccount,
  UserGroup,
} from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import {
  accessModel,
  effectiveAccess,
  openersOf,
  peopleIndex,
} from "./accessModel.ts";
import {
  clampPage,
  filterCounts,
  INITIAL_TABLE_STATE,
  isShared,
  listState,
  listSummary,
  matchesFilter,
  matchesSearch,
  middleTruncate,
  orderRows,
  pageCount,
  pageOfGroups,
  problemsFirst,
  rangeOf,
  reachOf,
  statusView,
  whoCanOpen,
  type FolderItem,
  type Reach,
} from "./table.ts";
import { createTableStore } from "./tableStore.ts";

const clone = <T>(value: unknown): T => JSON.parse(JSON.stringify(value)) as T;
const FOLDER = clone<SharedFolder>(
  CONTRACT_EXAMPLES.shareMgmtGetList.populated.value.data[0],
);
const FS = clone<ConfiguredFilesystem>(
  CONTRACT_EXAMPLES.fileSystemMgmtGetList.configured.value.data[0],
);
const SHARE = clone<SmbShareRow>(
  CONTRACT_EXAMPLES.smbGetShareList.one.value.data[0],
);
const USERS = clone<UserAccount[]>(
  CONTRACT_EXAMPLES.userMgmtGetUserList.several.value.data,
);
const GROUPS = clone<UserGroup[]>(
  CONTRACT_EXAMPLES.userMgmtGetGroupList.several.value.data,
);

const folder = (over: Partial<SharedFolder> = {}): SharedFolder => ({
  ...FOLDER,
  ...over,
});
const access = (
  ...entries: [string, string, number][]
): SharedFolderPrivileges => ({
  privilege: entries.map(
    ([type, name, perms]) =>
      ({ type, name, perms }) as unknown as SharedFolderPrivilege,
  ),
});

const SHARED: Reach = { smb: "on", guests: false, linux: "no" };
const NOT_SHARED: Reach = { smb: "none", guests: false, linux: "no" };

function item(
  name: string,
  over: Partial<FolderItem> = {},
  storage = "data",
): FolderItem {
  return {
    folder: folder({ uuid: `uuid-${name}`, name, comment: "" }),
    fs: undefined,
    state: { status: "ok" },
    reach: SHARED,
    who: { kind: "nobody" },
    storage: { key: storage, name: storage },
    ...over,
  };
}

describe("statusView", () => {
  it("reads OMV's codes, and shows an unknown one as itself", () => {
    expect(statusView("OK")).toEqual({ pill: "ok" });
    expect(statusView("ENOENT")).toEqual({
      pill: "critical",
      reason: "ENOENT",
    });
    expect(statusView("EFUTURE")).toEqual({ pill: "unknown", code: "EFUTURE" });
  });
});

describe("listState: the worse of the folder's and its file system's (0.3)", () => {
  const unmounted: ConfiguredFilesystem = { ...FS, mounted: false };
  const missing = { ...FS, status: 3 } as ConfiguredFilesystem;

  it.each([
    ["OK", FS, { status: "ok" }],
    ["OK", undefined, { status: "ok" }],
    // OMV reads ENOENT on an unmounted file system: the file system names the cause.
    ["ENOENT", unmounted, { status: "critical", reason: "fsNotMounted" }],
    ["OK", unmounted, { status: "critical", reason: "fsNotMounted" }],
    ["ENOENT", missing, { status: "critical", reason: "fsMissing" }],
    ["ENOENT", FS, { status: "critical", reason: "noFolder" }],
    ["ENOTDIR", FS, { status: "critical", reason: "notDir" }],
    ["ENOENT_DB_MNTENT", undefined, { status: "critical", reason: "fsGone" }],
    ["EFUTURE", FS, { status: "unknown", code: "EFUTURE" }],
    ["EFUTURE", unmounted, { status: "critical", reason: "fsNotMounted" }],
  ] as const)("%s on %o reads %o", (status, fs, expected) => {
    expect(listState({ status }, fs)).toEqual(expected);
  });
});

describe("reachOf and isShared", () => {
  const shares = (row?: Partial<SmbShareRow>) => ({
    data: row === undefined ? [] : [{ ...SHARE, sharedfolderref: "f", ...row }],
    failed: false,
  });
  const nfs = (has: boolean) => ({
    data: has ? [{ sharedfolderref: "f" }] : [],
    failed: false,
  });

  it("says each way in, and whether anything reaches it", () => {
    expect(reachOf("f", shares({ enable: true }), nfs(false), true)).toEqual({
      smb: "on",
      guests: false,
      linux: "no",
    });
    expect(reachOf("f", shares({ enable: true }), nfs(true), false)).toEqual({
      smb: "nasOff",
      guests: false,
      linux: "yes",
    });
    expect(
      reachOf("f", shares({ enable: false, guest: "allow" }), nfs(false), true),
    ).toEqual({ smb: "folderOff", guests: true, linux: "no" });
    // While SMB's own state is not known, an enabled share reads as on.
    expect(reachOf("f", shares({}), nfs(false), undefined).smb).toBe("on");
    expect(isShared(reachOf("f", shares(), nfs(false), true))).toBe(false);
    expect(isShared(reachOf("f", shares(), nfs(true), true))).toBe(true);
  });

  it("is loading or not known while a read is missing, and says neither shared nor not", () => {
    const loading = reachOf(
      "f",
      { data: undefined, failed: false },
      nfs(false),
      true,
    );
    expect(loading.smb).toBe("loading");
    expect(isShared(loading)).toBeUndefined();
    const failed = reachOf(
      "f",
      { data: undefined, failed: true },
      { data: undefined, failed: true },
      true,
    );
    expect(failed).toMatchObject({ smb: "unknown", linux: "unknown" });
    expect(isShared(failed)).toBeUndefined();
  });
});

describe("who can open it (7.2)", () => {
  const index = peopleIndex(USERS, GROUPS);

  it("counts people through their own entries and their groups, as effectiveAccess does", () => {
    const cases: SharedFolderPrivileges[] = [
      "" as SharedFolderPrivileges,
      access(["user", "alex", 7]),
      access(["group", "family", 5]),
      access(["group", "family", 7], ["user", "alex", 0]),
      access(["user", "sam", 5], ["group", "family", 0]),
      access(["user", "gone", 7], ["group", "old", 5]),
      access(
        ["user", "example-admin", 7],
        ["user", "example-user", 7],
        ["user", "example-2fa", 5],
        ["user", "alex", 7],
        ["user", "sam", 7],
        ["user", "robin", 5],
      ),
    ];
    for (const privileges of cases) {
      const model = accessModel(USERS, GROUPS, privileges);
      const expected = model.rows.filter(
        (r) =>
          r.kind === "user" &&
          !r.admin &&
          effectiveAccess(r, model, {}) !== "none",
      ).length;
      expect(
        openersOf(privileges, index).count,
        JSON.stringify(privileges),
      ).toBe(expected);
    }
  });

  it("says the words of the column", () => {
    const who = (privileges: SharedFolder["privileges"], reach = SHARED) =>
      whoCanOpen({ privileges }, reach, index);
    expect(who("")).toEqual({ kind: "nobody" });
    expect(who(access(["user", "alex", 7], ["user", "sam", 5]))).toEqual({
      kind: "people",
      count: 2,
    });
    const all = access(
      ...USERS.map((u) => ["user", u.name, 7] as [string, string, number]),
    );
    expect(who(all)).toEqual({ kind: "everyone" });
    // Guest access on a working share lets anyone in, whatever the entries say.
    expect(who("", { ...SHARED, guests: true })).toEqual({ kind: "network" });
    // On a share that is off, guests reach nothing: the entries are what counts.
    expect(who("", { smb: "folderOff", guests: true, linux: "no" })).toEqual({
      kind: "nobody",
    });
    expect(whoCanOpen({ privileges: "" }, SHARED, "loading")).toEqual({
      kind: "loading",
    });
    expect(whoCanOpen({ privileges: "" }, SHARED, "failed")).toEqual({
      kind: "unknown",
    });
  });

  it("with nobody listed, nobody can open it", () => {
    expect(
      whoCanOpen(
        { privileges: access(["user", "alex", 7]) },
        SHARED,
        peopleIndex([], []),
      ),
    ).toEqual({ kind: "nobody" });
  });
});

describe("filters, search and order", () => {
  const broken = item("Films", {
    state: { status: "critical", reason: "fsNotMounted" },
  });
  const odd = item("Odd", { state: { status: "unknown", code: "EFUTURE" } });
  const linuxOnly = item("Linux", {
    reach: { smb: "none", guests: false, linux: "yes" },
  });
  const notShared = item("Backups", { reach: NOT_SHARED });
  const unknown = item("Maybe", {
    reach: { smb: "unknown", guests: false, linux: "no" },
  });
  const photos = item("Photos", {
    folder: folder({ name: "Photos", comment: "Family pictures" }),
  });

  it("counts each quick filter over every folder", () => {
    expect(
      filterCounts([broken, odd, linuxOnly, notShared, unknown, photos]),
    ).toEqual({ all: 6, unreachable: 2, shared: 4, notShared: 1 });
    expect(matchesFilter(unknown, "shared")).toBe(false);
    expect(matchesFilter(unknown, "notShared")).toBe(false);
  });

  it("searches the name, the description and the storage, ignoring case", () => {
    expect(matchesSearch(photos, "PHOTO")).toBe(true);
    expect(matchesSearch(photos, "family")).toBe(true);
    expect(matchesSearch(photos, "DATA")).toBe(true);
    expect(matchesSearch(photos, "ok")).toBe(false);
    expect(matchesSearch(photos, "  ")).toBe(true);
  });

  it("puts problems first, Critical before Unknown, then by name in natural order", () => {
    const names = problemsFirst([
      item("folder-10"),
      odd,
      item("folder-9"),
      broken,
    ]).map((i) => i.folder.name);
    expect(names).toEqual(["Films", "Odd", "folder-9", "folder-10"]);
  });

  it("groups by storage only when two or more are shown, the worst group first", () => {
    expect(orderRows([item("a"), item("b")]).grouped).toBe(false);
    const { grouped, groups } = orderRows([
      item("Photos", {}, "Alpha"),
      item("Films", { state: broken.state }, "Media"),
      item("Music", {}, "Media"),
      item("Docs", {}, "Beta"),
    ]);
    expect(grouped).toBe(true);
    expect(
      groups.map((g) => [g.name, g.items.map((i) => i.folder.name)]),
    ).toEqual([
      ["Media", ["Films", "Music"]],
      ["Alpha", ["Photos"]],
      ["Beta", ["Docs"]],
    ]);
  });
});

describe("pages", () => {
  it("counts pages, clamps a page past the end, and states the rows shown", () => {
    expect(pageCount(0, 25)).toBe(1);
    expect(pageCount(140, 25)).toBe(6);
    expect(clampPage(5, 30, 25)).toBe(1);
    expect(clampPage(2, 0, 25)).toBe(0);
    expect(rangeOf(5, 25, 140)).toEqual({ from: 126, to: 140, total: 140 });
    expect(rangeOf(0, 25, 0)).toEqual({ from: 0, to: 0, total: 0 });
  });

  it("cuts the groups to the page, keeping a heading on each page a group runs onto", () => {
    const rows = (prefix: string, n: number, storage: string) =>
      Array.from({ length: n }, (_, i) =>
        item(`${prefix}-${String(i).padStart(2, "0")}`, {}, storage),
      );
    const { groups } = orderRows([
      ...rows("a", 20, "A"),
      ...rows("b", 10, "B"),
    ]);
    const second = pageOfGroups(groups, 1, 25);
    expect(second).toHaveLength(1);
    expect(second[0]).toMatchObject({ name: "B", count: 10 });
    expect(second[0]?.items).toHaveLength(5);
    const first = pageOfGroups(groups, 0, 25);
    expect(first.map((g) => g.items.length)).toEqual([20, 5]);
  });
});

describe("the summary", () => {
  it("answers with the count and how they are shared when all can be reached", () => {
    expect(
      listSummary([
        item("a"),
        item("b"),
        item("c", { reach: { ...SHARED, linux: "yes" } }),
        item("d", { reach: NOT_SHARED }),
      ]),
    ).toEqual([
      { kind: "count", count: 4 },
      { kind: "sharing", smb: 3, linux: 1, notShared: 1 },
    ]);
  });

  it("says which one cannot be reached and why, then the rest", () => {
    const films = item("Films", {
      state: { status: "critical", reason: "fsNotMounted" },
    });
    const facts = listSummary([item("a"), films]);
    expect(facts).toEqual([
      { kind: "cannot", count: 1, total: 2 },
      { kind: "why", item: films },
      { kind: "sharing", smb: 2, linux: 0, notShared: 0 },
    ]);
    const two = listSummary([
      films,
      { ...films, folder: folder({ name: "B" }) },
    ]);
    expect(two.map((f) => f.kind)).toEqual(["cannot", "sharing"]);
  });

  it("leaves the sharing sentence out while a folder's sharing is not known, and says nothing for none", () => {
    expect(
      listSummary([item("a", { reach: { ...SHARED, smb: "unknown" } })]),
    ).toEqual([{ kind: "count", count: 1 }]);
    expect(listSummary([])).toEqual([]);
  });
});

describe("the table store and the full path", () => {
  it("keeps changes for the session and resets to the first page, all folders, no search", () => {
    const store = createTableStore();
    let heard = 0;
    store.subscribe(() => {
      heard += 1;
    });
    store.set({ page: 3, search: "media", filter: "shared", technical: true });
    expect(store.getState()).toMatchObject({
      page: 3,
      search: "media",
      filter: "shared",
      technical: true,
    });
    store.reset();
    expect(store.getState()).toBe(INITIAL_TABLE_STATE);
    expect(INITIAL_TABLE_STATE).toEqual({
      page: 0,
      pageSize: 25,
      filter: "all",
      search: "",
      technical: false,
    });
    expect(heard).toBe(2);
  });

  it("cuts a long path in its middle, keeping both ends", () => {
    expect(middleTruncate("/srv/short/", 36)).toBe("/srv/short/");
    const cut = middleTruncate(
      "/srv/dev-disk-by-uuid-00000000-0000-4000-8000-000000000003/Photos/",
      20,
    );
    expect(cut).toHaveLength(20);
    expect(cut.startsWith("/srv/dev-d")).toBe(true);
    expect(cut.endsWith("Photos/")).toBe(true);
    expect(cut).toContain("…");
  });
});

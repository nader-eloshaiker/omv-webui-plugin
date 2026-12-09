// SPDX-License-Identifier: GPL-3.0-or-later
// The ZFS pages' pure parts (docs/design/redesign-zfs.md 1 to 3, 5) on the test VM's captured replies
// and on hand-written reports in ZFS's format: a pool drawn as its disks, the disks' counts, the space
// split by file system, what a pool holds, the list's order and its summary.
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import type { ZfsObject } from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import {
  parsePoolReport,
  poolState,
  type PoolReport,
  type ReportDisk,
} from "./zfsModel.ts";
import {
  diskCounts,
  holdsOf,
  otherFileSystems,
  poolPictureOf,
  poolSpace,
  problemsFirst,
  reportLabel,
  reportPath,
  withOffline,
  zfsSummary,
  type PictureInput,
  type SummaryInput,
} from "./zfsPages.ts";

const REPORTS = CONTRACT_EXAMPLES.zfsGetObjectDetails;
const LISTS = CONTRACT_EXAMPLES.zfsListPools;

const report = (name: keyof typeof REPORTS): PoolReport =>
  parsePoolReport(REPORTS[name].value);
const rows = (name: keyof typeof LISTS) =>
  LISTS[name].value.data as unknown as ZfsObject[];

/** A report written by hand in ZFS's format: lines joined by a line feed and a carriage return. */
const written = (...lines: string[]) => lines.join("\n\r");

const INPUT: PictureInput = {
  nameOf: (d: ReportDisk) => reportLabel(d.name),
  shapeOf: () => "hdd",
  rebuilt: null,
  was: (name) => `Was ${name}`,
  classLabel: (cls) => cls,
};

const MISSING_WITH_CLASSES = written(
  "  pool: tank",
  " state: DEGRADED",
  "config:",
  "",
  "\tNAME                     STATE     READ WRITE CKSUM",
  "\ttank                     DEGRADED     0     0     0",
  "\t  mirror-0               DEGRADED     0     0     0",
  "\t    ata-DISK-A           ONLINE       3     0  1.2K",
  "\t    1234567890123456789  UNAVAIL      0     0     0  was /dev/disk/by-id/ata-DISK-B-part1",
  "\tlogs",
  "\t  ata-DISK-C             ONLINE       0     0     0",
  "\tspares",
  "\t  ata-DISK-D             AVAIL",
  "",
  "errors: No known data errors",
);

describe("a pool drawn as its disks (1.1)", () => {
  it("draws a mirror's two working disks in one group", () => {
    const picture = poolPictureOf(report("mirror"), INPUT);
    expect(picture?.groups).toHaveLength(1);
    expect(picture?.groups[0]?.layout).toBe("mirror");
    expect(picture?.groups[0]?.members.map((m) => m.role)).toEqual([
      "working",
      "working",
    ]);
    expect(picture?.spares).toEqual([]);
  });

  it("draws a replacement as one slot: the new disk rebuilding, with the old one's name", () => {
    const picture = poolPictureOf(report("mirrorReplacing"), {
      ...INPUT,
      rebuilt: 14.4,
    });
    const members = picture?.groups[0]?.members ?? [];
    expect(members).toHaveLength(2);
    expect(members[1]).toMatchObject({ role: "rebuilding", progress: 14 });
    expect(members[1]?.note).toMatch(/^Was /);
  });

  it("draws a missing disk as an empty slot, a spare apart and a class after it", () => {
    const picture = poolPictureOf(parsePoolReport(MISSING_WITH_CLASSES), INPUT);
    expect(picture?.groups[0]?.members).toEqual([
      { id: "ata-DISK-A", role: "workingErrors", shape: "hdd" },
      { id: "", role: "missing", shape: "disk" },
    ]);
    expect(picture?.spares).toEqual([
      { id: "ata-DISK-D", role: "spare", shape: "hdd" },
    ]);
    expect(picture?.classes).toEqual([
      {
        label: "logs",
        members: [{ id: "ata-DISK-C", role: "working", shape: "hdd" }],
      },
    ]);
  });

  it("claims nothing for a report it could not read", () => {
    expect(poolPictureOf({ known: false }, INPUT)).toBeNull();
  });

  it("draws one disk faded for the take-offline dialog", () => {
    const picture = poolPictureOf(report("mirror"), INPUT);
    const id = picture?.groups[0]?.members[0]?.id ?? "";
    const after = withOffline(picture?.groups ?? [], id);
    expect(after[0]?.members.map((m) => m.role)).toEqual([
      "offline",
      "working",
    ]);
    // A missing disk has no name to match.
    expect(withOffline(picture?.groups ?? [], "")[0]?.members[0]?.role).toBe(
      "working",
    );
  });

  it("finds a disk by the path its report name stands for", () => {
    expect(reportPath("sdb")).toBe("/dev/sdb");
    expect(reportPath("nvme0n1")).toBe("/dev/nvme0n1");
    expect(reportPath("ata-DISK-A-part1")).toBe(
      "/dev/disk/by-id/ata-DISK-A-part1",
    );
    expect(reportPath("/dev/sdc1")).toBe("/dev/sdc1");
    expect(reportLabel("ata-DISK-A-part1")).toBe("ata-DISK-A");
  });
});

describe("the disks' counts (2)", () => {
  it("counts the working, missing and spare disks", () => {
    expect(diskCounts(report("mirror"))).toMatchObject({
      places: 2,
      working: 2,
      missing: 0,
      spares: 0,
    });
    expect(diskCounts(parsePoolReport(MISSING_WITH_CLASSES))).toMatchObject({
      places: 2,
      working: 1,
      missing: 1,
      spares: 1,
    });
    expect(diskCounts(report("mirrorDegraded"))).toMatchObject({
      places: 2,
      working: 1,
      offline: 1,
    });
  });

  it("counts a replacement with its old disk still working as working", () => {
    expect(diskCounts(report("mirrorReplacing"))).toMatchObject({
      places: 2,
      working: 2,
    });
  });
});

describe("the pool's space (1.3)", () => {
  it("splits the pool's space by the file systems directly on it", () => {
    const list = rows("mirrorWithFs");
    const pool = list.find((r) => r.type === "Pool");
    if (pool === undefined) {
      throw new Error("no pool");
    }
    const space = poolSpace(list, pool);
    const root = list.find((r) => r.path === pool.path && r.type !== "Pool");
    expect(space?.total).toBe((root?.used ?? 0) + (root?.available ?? 0));
    expect(space?.parts.map((p) => p.name)).toEqual(["media"]);
    expect(space?.own).toBeGreaterThanOrEqual(0);
  });

  it("counts a file system inside another only in its parent", () => {
    const base = { type: "Filesystem", size: null, available: 0 };
    const list = [
      { ...base, type: "Pool", path: "tank", used: 0 },
      { ...base, path: "tank", poolroot: true, used: 100, available: 900 },
      { ...base, path: "tank/media", used: 60 },
      { ...base, path: "tank/media/photos", used: 20 },
      { ...base, path: "tank/backup", used: 30, size: 500 },
    ] as unknown as ZfsObject[];
    const space = poolSpace(list, { path: "tank", capacity: 10 });
    expect(space).toMatchObject({
      total: 1000,
      own: 10,
      percent: 10,
      free: 900,
    });
    expect(space?.parts).toEqual([
      { name: "media", used: 60, limit: null },
      { name: "backup", used: 30, limit: 500 },
    ]);
    expect(holdsOf(list, "tank").shown.map((r) => r.path)).toEqual([
      "tank/media",
      "tank/media/photos",
      "tank/backup",
    ]);
    expect(otherFileSystems(list, { path: "tank/media" }, "tank")).toBe(2);
  });

  it("names three file systems and counts the rest", () => {
    const list = ["a", "b", "c", "d", "e"].map((n) => ({
      type: "Filesystem",
      path: `tank/${n}`,
    })) as unknown as ZfsObject[];
    const held = holdsOf(list, "tank");
    expect(held.shown).toHaveLength(3);
    expect(held.more).toBe(2);
  });
});

describe("the list's order and summary (2)", () => {
  const view = (
    path: string,
    reportName: keyof typeof REPORTS,
    listName: keyof typeof LISTS,
    capacity?: number,
  ): SummaryInput & { status: ReturnType<typeof poolState>["status"] } => {
    const r = report(reportName);
    const row = rows(listName).find((x) => x.type === "Pool");
    if (row === undefined) {
      throw new Error("no pool");
    }
    const state = poolState(row, r);
    return {
      row: { path, capacity },
      state,
      report: r,
      status: state.status,
    };
  };

  it("says how many pools there are, and that they are fine", () => {
    expect(
      zfsSummary([
        view("tank", "mirror", "mirror"),
        view("archive", "raidz1", "raidz1"),
      ]),
    ).toEqual([
      { kind: "count", count: 2 },
      { kind: "fine", count: 2, others: false, kept: true },
    ]);
  });

  it("puts the pool that needs the reader first, then the full one, then the work", () => {
    const facts = zfsSummary([
      view("archive", "mirrorChecking", "mirrorChecking", 86),
      view("tank", "mirrorDegraded", "mirrorDegraded"),
    ]);
    expect(facts[0]).toEqual({ kind: "needYou", count: 1, total: 2 });
    expect(facts[1]).toMatchObject({
      kind: "problem",
      status: "critical",
      pool: "tank",
      what: "offlineDisk",
      disks: 1,
    });
    expect(facts[2]).toEqual({
      kind: "full",
      status: "warning",
      pool: "archive",
      percent: 86,
    });
    expect(facts[3]).toMatchObject({
      kind: "busy",
      pool: "archive",
      what: "check",
      percent: 1,
    });
    expect(facts).toHaveLength(4);
  });

  it("does not call a stripe protected", () => {
    expect(zfsSummary([view("tank", "stripe", "stripe")])).toEqual([
      { kind: "count", count: 1 },
      { kind: "fine", count: 1, others: false, kept: false },
    ]);
  });

  it("orders the list problems first, then by name", () => {
    const ordered = problemsFirst([
      view("b", "mirror", "mirror"),
      view("a", "mirror", "mirror"),
      view("z", "mirrorDegraded", "mirrorDegraded"),
    ]);
    expect(ordered.map((v) => v.row.path)).toEqual(["z", "a", "b"]);
  });
});

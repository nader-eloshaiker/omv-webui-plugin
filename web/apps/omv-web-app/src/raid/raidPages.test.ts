// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import type { ArrayState, Report } from "./raidModel.ts";
import {
  isKnownLevel,
  isWorking,
  pictureMembers,
  problemsFirst,
  raidSummary,
  shortDevice,
  withoutMember,
  type SummaryInput,
} from "./raidPages.ts";

const state = (
  kind: ArrayState["kind"],
  status: ArrayState["status"],
  more: Partial<ArrayState> = {},
): ArrayState => ({
  kind,
  status,
  progress: null,
  short: 0,
  rebuildingOnto: null,
  text: "clean",
  ...more,
});

const report = (more: Partial<Extract<Report, { known: true }>>): Report => ({
  known: true,
  members: [],
  working: 0,
  rebuilding: 0,
  spares: 0,
  failed: 0,
  missing: 0,
  ...more,
});

const view = (
  devicefile: string,
  s: ArrayState,
  r: Report | null = null,
  level = "raid1",
): SummaryInput => ({ row: { devicefile, level }, state: s, report: r });

describe("shortDevice", () => {
  it.each([
    ["/dev/md0", "md0"],
    ["/dev/sdb", "sdb"],
    ["/dev/md/media", "md/media"],
    ["md0", "md0"],
  ])("%s reads as %s", (from, to) => {
    expect(shortDevice(from)).toBe(to);
  });
});

describe("isKnownLevel and isWorking", () => {
  it("knows the levels it draws, and nothing else", () => {
    expect(isKnownLevel("raid1")).toBe(true);
    expect(isKnownLevel("linear")).toBe(true);
    expect(isKnownLevel("unknown")).toBe(false);
    expect(isKnownLevel("other")).toBe(false);
  });
  it("draws a bar only while the kernel works, not while it waits", () => {
    expect(isWorking({ kind: "resyncing" })).toBe(true);
    expect(isWorking({ kind: "rebuilding" })).toBe(true);
    expect(isWorking({ kind: "checking" })).toBe(true);
    expect(isWorking({ kind: "resyncPending" })).toBe(false);
    expect(isWorking({ kind: "resyncDelayed" })).toBe(false);
    expect(isWorking({ kind: "ok" })).toBe(false);
  });
});

describe("pictureMembers", () => {
  const hdd = () => "hdd" as const;

  it("claims nothing when the report gives no roles", () => {
    expect(pictureMembers(null, state("ok", "ok"), hdd)).toBeNull();
    expect(pictureMembers({ known: false }, state("ok", "ok"), hdd)).toBeNull();
  });

  it("draws the missing slots first, then the disks by name, with their roles and kinds", () => {
    const r = report({
      members: [
        { device: "/dev/sdc", role: "working", words: "active sync" },
        { device: "/dev/sdb", role: "failed", words: "faulty" },
        { device: "/dev/sdd", role: "rebuilding", words: "spare rebuilding" },
      ],
      missing: 1,
    });
    const shapes = (d: string) => (d === "/dev/sdb" ? "ssd" : "disk");
    const members = pictureMembers(
      r,
      state("rebuilding", "critical", {
        progress: { percent: 45.7, minutesLeft: 3 },
      }),
      shapes,
    );
    expect(members).toEqual([
      { id: "", role: "missing", shape: "disk" },
      { id: "sdb", role: "failed", shape: "ssd", progress: undefined },
      { id: "sdc", role: "working", shape: "disk", progress: undefined },
      { id: "sdd", role: "rebuilding", shape: "disk", progress: 45 },
    ]);
  });

  it("draws a role these pages do not name as a disk in the array", () => {
    const r = report({
      members: [{ device: "/dev/sdb", role: "other", words: "journal" }],
    });
    expect(pictureMembers(r, state("ok", "ok"), hdd)?.[0]?.role).toBe(
      "working",
    );
  });
});

describe("withoutMember", () => {
  const members = [
    { id: "sdb", role: "working", shape: "hdd" },
    { id: "sdc", role: "working", shape: "hdd" },
    { id: "sdd", role: "spare", shape: "hdd" },
  ] as const;

  it("leaves an empty slot where a disk of the array stood", () => {
    expect(withoutMember(members, "sdb")).toEqual([
      { id: "", role: "missing", shape: "disk" },
      members[1],
      members[2],
    ]);
  });

  it("lets a spare simply leave", () => {
    expect(withoutMember(members, "sdd")).toEqual([members[0], members[1]]);
  });

  it("changes nothing for a disk it does not have", () => {
    expect(withoutMember(members, "sdx")).toEqual([...members]);
  });
});

describe("problemsFirst", () => {
  it("puts Critical, then Unknown, then Warning, then OK, each by name", () => {
    const views = [
      view("/dev/md10", state("ok", "ok")),
      view("/dev/md2", state("resyncing", "warning")),
      view("/dev/md1", state("ok", "ok")),
      view("/dev/md3", state("unread", "unknown")),
      view("/dev/md4", state("degraded", "critical")),
    ];
    expect(problemsFirst(views).map((v) => v.row.devicefile)).toEqual([
      "/dev/md4",
      "/dev/md3",
      "/dev/md2",
      "/dev/md1",
      "/dev/md10",
    ]);
  });
});

describe("raidSummary", () => {
  it("says nothing for no array", () => {
    expect(raidSummary([])).toEqual([]);
  });

  it("says how many, and that they are protected, when every array is fine", () => {
    expect(
      raidSummary([
        view("/dev/md0", state("ok", "ok")),
        view("/dev/md1", state("ok", "ok"), null, "raid5"),
      ]),
    ).toEqual([
      { kind: "count", count: 2 },
      { kind: "fine", count: 2, others: false, kept: true },
    ]);
  });

  it("never calls a stripe protected", () => {
    expect(
      raidSummary([view("/dev/md0", state("ok", "ok"), null, "raid0")]),
    ).toEqual([
      { kind: "count", count: 1 },
      { kind: "fine", count: 1, others: false, kept: false },
    ]);
  });

  it("leads with how many need the reader, names each, then the work, then the rest", () => {
    const facts = raidSummary([
      view("/dev/md2", state("ok", "ok")),
      view(
        "/dev/md1",
        state("resyncing", "warning", {
          progress: { percent: 45.2, minutesLeft: 60 },
        }),
      ),
      view(
        "/dev/md0",
        state("degraded", "critical", { short: 1 }),
        report({ failed: 1, working: 1 }),
      ),
    ]);
    expect(facts).toEqual([
      { kind: "needYou", count: 1, total: 3 },
      {
        kind: "problem",
        status: "critical",
        device: "md0",
        what: "failedDisk",
        disks: 1,
        percent: null,
      },
      { kind: "busy", device: "md1", what: "resync", percent: 45 },
      { kind: "fine", count: 1, others: true, kept: true },
    ]);
  });

  it("tells a missing disk from a failed one, and says so when the report could not be read", () => {
    const missing = raidSummary([
      view(
        "/dev/md0",
        state("degraded", "critical", { short: 1 }),
        report({ missing: 1, working: 1 }),
      ),
    ]);
    expect(missing[1]).toMatchObject({ what: "missingDisk", disks: 1 });
    const unread = raidSummary([
      view("/dev/md0", state("degraded", "critical", { short: null })),
    ]);
    expect(unread[1]).toMatchObject({ what: "short" });
  });

  it("counts an unreadable or unrecognised state as needing the reader, in the Unknown shape", () => {
    const facts = raidSummary([
      view("/dev/md0", state("unread", "unknown")),
      view("/dev/md1", state("unrecognised", "unknown")),
    ]);
    expect(facts[0]).toEqual({ kind: "needYou", count: 2, total: 2 });
    expect(facts.slice(1).map((f) => f.kind === "problem" && f.status)).toEqual(
      ["unknown", "unknown"],
    );
  });

  it("names three at most and counts the rest", () => {
    const facts = raidSummary(
      ["0", "1", "2", "3", "4"].map((n) =>
        view(`/dev/md${n}`, state("inactive", "critical")),
      ),
    );
    expect(facts.filter((f) => f.kind === "problem")).toHaveLength(3);
    expect(facts).toContainEqual({ kind: "more", count: 2, of: "problems" });
  });
});

// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import {
  layoutBlocks,
  layoutGlyphDisks,
  snapshotPositions,
  snapshotTime,
  spaceLayout,
  spaceSegments,
} from "./poolPicture.ts";

const letters = (rows: ReturnType<typeof layoutBlocks>) =>
  (rows ?? []).map((row) => row.map((b) => b?.letter ?? "-").join(""));

describe("layoutBlocks", () => {
  it("keeps the same letter on every disk of a mirror", () => {
    expect(letters(layoutBlocks("mirror", 2))).toEqual(["AA", "BB", "CC"]);
  });

  it("moves one parity block left each row in RAID-Z1, as RAID5", () => {
    expect(letters(layoutBlocks("raidz1", 3))).toEqual(["ABP", "CPD", "PEF"]);
  });

  it("draws P, Q and R in RAID-Z3, moving together", () => {
    expect(letters(layoutBlocks("raidz3", 5))).toEqual([
      "QRABP",
      "RCDPQ",
      "EFPQR",
    ]);
  });

  it("spreads a stripe and draws nothing for dRAID", () => {
    expect(letters(layoutBlocks("stripe", 2))).toEqual(["AB", "CD", "EF"]);
    expect(layoutBlocks("draid", 4)).toBeNull();
  });

  it("draws a glyph within the layout's range", () => {
    expect(layoutGlyphDisks("mirror", 0)).toBe(2);
    expect(layoutGlyphDisks("raidz3", 2)).toBe(5);
    expect(layoutGlyphDisks("raidz3", 9)).toBe(6);
    expect(layoutGlyphDisks("raidz1", 4)).toBe(4);
  });
});

describe("spaceSegments", () => {
  const parts = [
    { name: "media", used: 300 },
    { name: "backup", used: 500, limit: 800 },
    { name: "docs", used: 20 },
  ];

  it("orders file systems largest first, each in its series, the own folder last and muted", () => {
    const s = spaceSegments(parts, 10);
    expect(s.map((x) => [x.kind, x.name, x.series])).toEqual([
      ["fs", "backup", 1],
      ["fs", "media", 2],
      ["fs", "docs", 3],
      ["own", "", 0],
    ]);
    expect(s[0]?.limit).toBe(800);
  });

  it("folds beyond three into others, in the fourth series", () => {
    const many = [...parts, { name: "a", used: 5 }, { name: "b", used: 4 }];
    const s = spaceSegments(many, 0);
    expect(s.map((x) => x.name || x.kind)).toEqual([
      "backup",
      "media",
      "docs",
      "others",
    ]);
    expect(s[3]?.used).toBe(9);
    expect(s[3]?.count).toBe(2);
  });

  it("keeps four named when there are exactly four", () => {
    const four = [...parts, { name: "a", used: 5 }];
    expect(spaceSegments(four, 0).map((x) => x.series)).toEqual([1, 2, 3, 4]);
  });

  it("lights only the highlighted file system and mutes the rest with the own folder", () => {
    const s = spaceSegments(parts, 10, "media");
    expect(s.map((x) => [x.kind, x.name, x.series, x.used])).toEqual([
      ["fs", "media", 1, 300],
      ["others", "", 0, 530],
    ]);
  });

  it("lays segments out with gaps and a least width", () => {
    const s = spaceSegments(
      [
        { name: "a", used: 1 },
        { name: "b", used: 500 },
      ],
      0,
    );
    const boxes = spaceLayout(s, 1000, 100);
    expect(boxes[0]).toEqual({ x: 0, w: 48 });
    expect(boxes[1]).toEqual({ x: 50, w: 3 });
  });
});

describe("snapshotPositions", () => {
  const now = new Date(2026, 11, 5, 12, 0, 0).getTime();

  it("reads the NAS's own names as local times", () => {
    expect(snapshotTime("2026-12-05_06-00-00")).toBe(
      new Date(2026, 11, 5, 6, 0, 0).getTime(),
    );
    expect(snapshotTime("before-upgrade")).toBeNull();
  });

  it("places dated snapshots by time, between the start and Now", () => {
    const xs = snapshotPositions(
      ["2026-12-05_00-00-00", "2026-12-05_06-00-00"],
      now,
      0,
      110,
    );
    expect(xs).toEqual([0, 50]);
  });

  it("stands other names evenly between their neighbours", () => {
    const xs = snapshotPositions(
      ["2026-12-05_00-00-00", "before-upgrade", "2026-12-05_06-00-00"],
      now,
      0,
      110,
    );
    expect(xs).toEqual([0, 25, 50]);
  });

  it("spaces undated snapshots evenly", () => {
    expect(snapshotPositions(["a", "b", "c"], now, 0, 110)).toEqual([
      0, 50, 100,
    ]);
  });

  it("keeps points apart and short of Now", () => {
    const xs = snapshotPositions(
      ["2026-12-05_00-00-00", "2026-12-05_11-59-58", "2026-12-05_11-59-59"],
      now,
      0,
      110,
    );
    expect(xs).toEqual([0, 90, 100]);
  });
});

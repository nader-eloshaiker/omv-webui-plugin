// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import {
  arrayOrder,
  glyphDiskCount,
  levelBlocks,
  levelWidth,
  type PictureMember,
} from "./arrayPicture.ts";

const letters = (rows: ReturnType<typeof levelBlocks>) =>
  rows.map((row) => row.map((b) => (b ? b.letter : "-")).join(""));

describe("levelBlocks", () => {
  it("keeps a copy of every block on every disk of a mirror", () => {
    expect(letters(levelBlocks("raid1", 3))).toEqual(["AAA", "BBB", "CCC"]);
  });

  it("moves parity one disk to the left each row", () => {
    expect(letters(levelBlocks("raid5", 3))).toEqual(["ABP", "CPD", "PEF"]);
  });

  it("keeps two parity blocks per row with double parity", () => {
    const rows = levelBlocks("raid6", 4);
    for (const row of rows) {
      expect(row.filter((b) => b?.parity)).toHaveLength(2);
    }
  });

  it("mirrors pairs and stripes across them", () => {
    expect(letters(levelBlocks("raid10", 4))).toEqual(["AABB", "CCDD", "EEFF"]);
  });

  it("spreads a stripe with no copy", () => {
    expect(letters(levelBlocks("raid0", 2))).toEqual(["AB", "CD", "EF"]);
  });

  it("fills the first disk of a join before the next", () => {
    expect(letters(levelBlocks("linear", 2))).toEqual(["AD", "B-", "C-"]);
  });
});

describe("the glyph's size", () => {
  it("draws at least the disks a level needs, and at most five", () => {
    expect(glyphDiskCount("raid6", 2)).toBe(4);
    expect(glyphDiskCount("raid5", 0)).toBe(3);
    expect(glyphDiskCount("raid1", 8)).toBe(5);
  });

  it("is as wide as its columns and the gaps between them", () => {
    expect(levelWidth(2)).toBe(32);
  });
});

describe("arrayOrder", () => {
  it("stands the spares apart, after the disks in the array", () => {
    const members: PictureMember[] = [
      { id: "sdd", role: "spare", shape: "hdd" },
      { id: "sdb", role: "failed", shape: "hdd" },
      { id: "", role: "missing", shape: "disk" },
    ];
    const { inside, spares } = arrayOrder(members);
    expect(inside.map((m) => m.role)).toEqual(["failed", "missing"]);
    expect(spares.map((m) => m.id)).toEqual(["sdd"]);
  });
});

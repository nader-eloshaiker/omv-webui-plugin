// SPDX-License-Identifier: GPL-3.0-or-later
// The file systems list's pure logic: the order, the groups and the summary sentences.
import { describe, expect, it } from "vitest";
import {
  freeGiB,
  fsName,
  fsRows,
  fsSummary,
  groupFs,
  sortFs,
} from "./fsModel.ts";

const texts = (which: Parameters<typeof fsRows>[0]) =>
  fsSummary(fsRows(which)).map((s) => s.text);

describe("the file systems list", () => {
  it("calls one with no label by its format and partition", () => {
    const names = fsRows("normal").map(fsName);
    expect(names).toContain("XFS on sdg1");
  });

  it("puts a problem first, then the fullest", () => {
    const mounted = (which: Parameters<typeof fsRows>[0]) =>
      sortFs(fsRows(which).filter((r) => r.state !== "notMounted")).map(
        (r) => r.id,
      );
    expect(mounted("normal")).toEqual(["system", "data"]);
    expect(mounted("warning")).toEqual(["data", "system"]);
    expect(mounted("missing")).toEqual(["data", "system"]);
  });

  it("groups the mounted ones first and the found ones after", () => {
    const groups = groupFs(fsRows("normal"));
    expect(groups.map((g) => [g.id, g.rows.length])).toEqual([
      ["mounted", 2],
      ["found", 2],
    ]);
    expect(groupFs(fsRows("empty")).map((g) => g.id)).toEqual(["mounted"]);
  });

  it("works out the free space from the size and the share used", () => {
    const system = fsRows("normal").find((r) => r.id === "system");
    expect(system && freeGiB(system)).toBe(16.9);
    const found = fsRows("normal").find((r) => r.id === "old-pc");
    expect(found && freeGiB(found)).toBeNull();
  });

  it("answers in whole sentences, the problem before how full", () => {
    expect(texts("normal")).toEqual([
      "2 file systems.",
      "The fullest is 10% full.",
      "2 more were found on the disks and are not mounted.",
    ]);
    expect(texts("warning")).toEqual([
      "2 file systems.",
      "Data is 88% full, past its warning level of 85%.",
      "2 more were found on the disks and are not mounted.",
    ]);
    expect(texts("missing")[1]).toBe(
      "Data is missing: its disk may be disconnected or have failed.",
    );
    expect(texts("empty")).toEqual(["Only the system drive is mounted."]);
  });
});

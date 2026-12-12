// SPDX-License-Identifier: GPL-3.0-or-later
// The count behind the name of the small drawing beside the answer: the disks by the health the map
// shows for each, so the name never says more than the map.
import type { NasHealth } from "@atrium-ui/react-ui-components";
import { describe, expect, it } from "vitest";
import { diskTally } from "./nasFront.ts";

const disks = (...health: NasHealth[]) => health.map((h) => ({ health: h }));

describe("diskTally", () => {
  it("counts every disk OK when each is", () => {
    expect(diskTally(disks("ok", "ok", "ok"))).toEqual({
      ok: 3,
      problem: 0,
      unknown: 0,
    });
  });

  it("counts a warning and a critical disk as problems, and a disk with no reading as unknown", () => {
    expect(
      diskTally(disks("ok", "warning", "unknown", "critical", "unknown")),
    ).toEqual({ ok: 1, problem: 2, unknown: 2 });
  });

  it("counts nothing for no disks", () => {
    expect(diskTally([])).toEqual({ ok: 0, problem: 0, unknown: 0 });
  });
});

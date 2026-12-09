// SPDX-License-Identifier: GPL-3.0-or-later
// The RAID forms' rules (docs/design/redesign-raid.md 4, 5; phase-5-raid.md 0.4, 0.9, 4.3; P3, D15):
// the level that follows the disks and is never Stripe, what a press refuses, what the run is given,
// which disk is taken as chosen, and the array as it will be.
import type { DiskDevice, MdArray } from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import type { PictureMember } from "./arrayPicture.ts";
import type { RaidDiskChoice } from "./raidChoices.ts";
import {
  addProblems,
  blankCreateForm,
  createChoicesOf,
  createFormOfDraft,
  createProblems,
  draftOfCreateForm,
  initialPurpose,
  levelOf,
  membersAfter,
  modeOfRun,
  pickedOf,
  protectionAfter,
  recommendedLevel,
  type CreateForm,
} from "./raidForm.ts";

const GIB = 1024 ** 3;
const disk = (name: string, gib = 8): RaidDiskChoice => ({
  group: "empty",
  holds: [],
  disk: {
    devicefile: `/dev/disk/by-id/ata-${name}`,
    canonicaldevicefile: `/dev/${name}`,
    devicename: name,
    size: String(gib * GIB),
  } as DiskDevice,
});
const form = (patch: Partial<CreateForm> = {}): CreateForm => ({
  ...blankCreateForm(),
  ...patch,
});

describe("the level follows the disks", () => {
  it.each([
    [0, null],
    [1, null],
    [2, "mirror"],
    [3, "raid5"],
    [4, "raid6"],
    [6, "raid6"],
  ])("%i disks: %s", (count, level) => {
    expect(recommendedLevel(count)).toBe(level);
    expect(levelOf(form(), count)).toBe(level);
  });

  it("never recommends Stripe, and keeps the person's own choice", () => {
    for (let n = 0; n < 10; n += 1) {
      expect(recommendedLevel(n)).not.toBe("stripe");
    }
    expect(levelOf(form({ level: "stripe" }), 3)).toBe("stripe");
    expect(levelOf(form({ level: "raid10" }), 2)).toBe("raid10");
  });

  it("does not bring Stripe back from a draft", () => {
    const draft = draftOfCreateForm(
      form({ disks: ["a", "b"], level: "stripe", hold: "empty" }),
    );
    expect(createFormOfDraft(draft)).toMatchObject({
      disks: ["a", "b"],
      level: null,
      hold: "empty",
    });
    expect(createFormOfDraft(null)).toEqual(blankCreateForm());
  });
});

describe("what pressing the primary refuses (0.9)", () => {
  it("asks for disks and a level when nothing is chosen", () => {
    expect(createProblems(form(), 0).map((p) => p.kind)).toEqual([
      "min",
      "chooseLevel",
    ]);
  });

  it("asks for the disks the chosen level needs", () => {
    expect(createProblems(form({ level: "raid5" }), 2)).toEqual([
      { field: "disks", kind: "minFor", need: 3, level: "raid5" },
    ]);
    expect(createProblems(form({ level: "raid6" }), 3)).toEqual([
      { field: "disks", kind: "minFor", need: 4, level: "raid6" },
    ]);
    expect(createProblems(form(), 2)).toEqual([]);
  });

  it("checks the tags only when a file system is made", () => {
    const long = "x".repeat(300);
    expect(createProblems(form({ tags: long }), 2)).toEqual([
      { field: "tags", kind: "tagsTooLong" },
    ]);
    expect(createProblems(form({ tags: long, hold: "empty" }), 2)).toEqual([]);
  });
});

describe("what the run is given", () => {
  it("is nothing while a press would be refused", () => {
    expect(createChoicesOf(form({ level: "raid5" }), [disk("sdb")])).toBeNull();
  });

  it("is the chosen disks, the level shown and what the array holds", () => {
    const chosen = [disk("sdb"), disk("sdc"), disk("sdd")];
    expect(createChoicesOf(form({ hold: "xfs" }), chosen)).toMatchObject({
      kind: "create",
      level: "raid5",
      forFiles: true,
      format: "xfs",
      targets: chosen.map((c) => ({ kind: "disk", disk: c.disk })),
    });
    expect(
      createChoicesOf(form({ hold: "empty", tags: "media" }), chosen),
    ).toMatchObject({ forFiles: false, tags: "" });
  });
});

describe("adding a disk", () => {
  it("has no default purpose when the choice is asked (D15)", () => {
    expect(initialPurpose("either", null)).toBeNull();
    expect(initialPurpose("either", "bigger")).toBe("bigger");
    expect(initialPurpose("replace", "bigger")).toBe("replace");
    expect(initialPurpose("spare", null)).toBe("spare");
  });

  it("takes one disk unless the array is made bigger, and the only one offered (4.3 A2)", () => {
    const offered = [disk("sdd"), disk("sde")];
    const keys = offered.map((c) => c.disk.devicefile);
    expect(pickedOf(keys, offered, false)).toHaveLength(1);
    expect(pickedOf(keys, offered, true)).toHaveLength(2);
    expect(pickedOf([], offered, false)).toEqual([]);
    expect(pickedOf([], [disk("sdd")], false)).toHaveLength(1);
    expect(pickedOf([], [disk("sdd")], true)).toEqual([]);
    // A disk no longer offered is simply not chosen.
    expect(pickedOf(["/dev/disk/by-id/ata-sdx"], offered, false)).toEqual([]);
  });

  it("asks for a purpose and a disk", () => {
    expect(addProblems(null, 0).map((p) => p.kind)).toEqual([
      "choosePurpose",
      "chooseDisk",
    ]);
    expect(addProblems("bigger", 0).map((p) => p.kind)).toEqual([
      "chooseDisks",
    ]);
    expect(addProblems("spare", 1)).toEqual([]);
  });

  it("knows the question a run was started from", () => {
    expect(modeOfRun("replace", "raid5")).toBe("replace");
    expect(modeOfRun("spare", "raid5")).toBe("either");
    expect(modeOfRun("bigger", "raid6")).toBe("either");
    expect(modeOfRun("spare", "raid1")).toBe("spare");
  });

  it("says what a replacement gives back (0.4)", () => {
    const mirror = { level: "raid1", numdevices: 2 } as MdArray;
    const raid6 = { level: "raid6", numdevices: 5 } as MdArray;
    expect(protectionAfter(mirror, 1)).toEqual({ left: 1, again: true });
    expect(protectionAfter(raid6, 2)).toEqual({ left: 1, again: false });
    expect(protectionAfter(raid6, 1)).toEqual({ left: 2, again: true });
  });
});

describe("the array as it will be", () => {
  const m = (id: string, role: PictureMember["role"]): PictureMember => ({
    id,
    role,
    shape: "disk",
  });
  const sdd = { id: "sdd", shape: "hdd" as const };

  it("puts the replacement in the missing slot, or the failed one's", () => {
    expect(
      membersAfter([m("", "missing"), m("sdc", "working")], "replace", [sdd]),
    ).toEqual([
      { id: "sdd", shape: "hdd", role: "joining", adding: true },
      m("sdc", "working"),
    ]);
    expect(
      membersAfter([m("sdb", "failed"), m("sdc", "working")], "replace", [
        sdd,
      ])[0],
    ).toMatchObject({ id: "sdd", role: "joining" });
  });

  it("stands a spare apart and joins each disk to grow", () => {
    const now = [m("sdb", "working"), m("sdc", "working")];
    expect(membersAfter(now, "spare", [sdd]).at(-1)).toMatchObject({
      id: "sdd",
      role: "spare",
      adding: true,
    });
    expect(
      membersAfter(now, "bigger", [sdd, { id: "sde", shape: "disk" }]),
    ).toHaveLength(4);
    expect(membersAfter(now, null, [sdd])).toEqual(now);
  });

  it("does not draw a disk twice once the array lists it, and stops marking it when done", () => {
    const listed = [m("sdd", "rebuilding"), m("sdc", "working")];
    expect(membersAfter(listed, "replace", [sdd])).toEqual([
      { ...m("sdd", "rebuilding"), adding: true },
      m("sdc", "working"),
    ]);
    expect(membersAfter(listed, "replace", [sdd], false)[0]).toMatchObject({
      adding: false,
    });
  });
});

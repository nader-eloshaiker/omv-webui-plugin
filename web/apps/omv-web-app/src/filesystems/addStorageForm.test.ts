// SPDX-License-Identifier: GPL-3.0-or-later
// Add storage's form as one form for one disk and several (redesign-add-storage 1.2 to 1.4): what it
// opens with, what switching keeps, what is chosen from what is offered, the problems a press finds,
// the estimated size, why a way cannot be chosen yet, and the choices a run starts with.
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import type { DiskDevice, MdArray } from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import {
  changedOptions,
  choicesOfRun,
  chosenOf,
  draftsOf,
  formOfRun,
  initialForm,
  newSizeBytes,
  shortDevice,
  storageProblems,
  switchMode,
  toFlowChoices,
  wayUnavailable,
  type KnownChoices,
  type StorageForm,
} from "./addStorageForm.ts";
import type { FlowDraft } from "./flowRun.ts";
import type { ArrayChoice, DiskChoice } from "./storageChoices.ts";
import { fit, wayBlocks } from "./storagePicture.ts";

const DISKS = CONTRACT_EXAMPLES.diskMgmtGetList.vmDisks.value
  .data as unknown as DiskDevice[];
const disk = (name: string) =>
  DISKS.find((d) => d.devicename === name) as DiskDevice;
const empty = (name: string): DiskChoice => ({
  kind: "disk",
  group: "empty",
  disk: disk(name),
  holds: [],
});
const ARRAY = CONTRACT_EXAMPLES.mdMgmtEnumerateDevices.mirrors
  .value[0] as unknown as MdArray;
const array: ArrayChoice = { kind: "raid", group: "raid", array: ARRAY };
const reuse: DiskChoice = {
  kind: "disk",
  group: "reuse",
  disk: disk("sdd"),
  holds: [{ device: "/dev/sdd1", label: "old-pc", type: "ntfs", size: null }],
} as DiskChoice;

const choices = (over: Partial<KnownChoices> = {}): KnownChoices => ({
  state: "known",
  empty: [empty("sdb"), empty("sdc")],
  raid: [],
  reuse: [],
  unusable: [],
  ...over,
});
const key = (name: string) => disk(name).devicefile;
const form = (over: Partial<StorageForm> = {}): StorageForm => ({
  ...initialForm("single", {}, null),
  ...over,
});

describe("initialForm", () => {
  it("opens in the address's mode with EXT4, a mirror, no tags and 85%", () => {
    expect(initialForm("multi", {}, null)).toEqual({
      mode: "multi",
      one: null,
      several: [],
      format: "ext4",
      profile: "raid1",
      tags: "",
      level: 85,
    });
  });

  it("chooses a disk handed over from its page, over what was chosen before", () => {
    const drafts: Partial<Record<"single" | "multi", FlowDraft>> = {
      single: {
        chosen: [key("sdb")],
        format: "xfs",
        profile: "raid1",
        tags: "Media",
        level: 90,
      },
    };
    expect(initialForm("single", drafts, key("sdd"))).toMatchObject({
      one: key("sdd"),
      format: "xfs",
      tags: "Media",
      level: 90,
    });
    expect(initialForm("single", drafts, null).one).toBe(key("sdb"));
  });

  it("keeps both modes' answers as drafts, so Choose again returns to them", () => {
    const drafts = draftsOf(
      form({ one: key("sdb"), several: [key("sdb"), key("sdc")] }),
    );
    expect(drafts.single.chosen).toEqual([key("sdb")]);
    expect(drafts.multi.chosen).toEqual([key("sdb"), key("sdc")]);
  });
});

describe("switchMode", () => {
  it("carries the one disk into several, and the first of several back", () => {
    const one = form({ one: key("sdc") });
    const several = switchMode(one, "multi", choices());
    expect(several).toMatchObject({ mode: "multi", several: [key("sdc")] });
    expect(switchMode(several, "single", choices())).toMatchObject({
      mode: "single",
      one: key("sdc"),
    });
    expect(
      switchMode(form({ mode: "multi", several: [key("sdb")] }), "single", null)
        .one,
    ).toBe(key("sdb"));
  });

  it("never carries an array into several: arrays are not combined (7.1)", () => {
    const one = form({ one: ARRAY.devicefile });
    expect(
      switchMode(one, "multi", choices({ raid: [array] })).several,
    ).toEqual([]);
  });

  it("keeps the format, the way, the tags and the level", () => {
    const one = form({ format: "xfs", profile: "raid0", tags: "A", level: 0 });
    expect(switchMode(one, "multi", choices())).toMatchObject({
      format: "xfs",
      profile: "raid0",
      tags: "A",
      level: 0,
    });
  });
});

describe("chosenOf", () => {
  it("chooses a single offered device by itself, and nothing that is no longer offered", () => {
    const one = choices({ empty: [empty("sdb")] });
    expect(chosenOf(form(), one)).toEqual([empty("sdb")]);
    expect(chosenOf(form({ one: key("sdd") }), choices())).toEqual([]);
  });

  it("lists several in the order offered, which is the order typed (7.2)", () => {
    const several = form({ mode: "multi", several: [key("sdc"), key("sdb")] });
    expect(
      chosenOf(several, choices()).map((c) =>
        c.kind === "disk" ? c.disk.devicename : "",
      ),
    ).toEqual(["sdb", "sdc"]);
  });

  it("offers arrays to one disk only", () => {
    const offered = choices({ raid: [array] });
    expect(chosenOf(form({ one: ARRAY.devicefile }), offered)).toEqual([array]);
    expect(
      chosenOf(form({ mode: "multi", several: [ARRAY.devicefile] }), offered),
    ).toEqual([]);
  });
});

describe("storageProblems", () => {
  it("asks for a disk, enough disks for the way, and a tag list that fits", () => {
    expect(storageProblems(form(), [])).toEqual([
      { field: "disk", kind: "choose" },
    ]);
    expect(
      storageProblems(form({ mode: "multi", profile: "raid10" }), [
        empty("sdb"),
        empty("sdc"),
      ]),
    ).toEqual([{ field: "disk", kind: "min", need: 4 }]);
    expect(
      storageProblems(form({ tags: "x".repeat(201) }), [empty("sdb")]),
    ).toEqual([{ field: "tags", kind: "tagsTooLong" }]);
    expect(storageProblems(form(), [empty("sdb")])).toEqual([]);
  });

  it("counts the options changed from their defaults", () => {
    expect(changedOptions(form())).toBe(0);
    expect(changedOptions(form({ tags: " " }))).toBe(0);
    expect(changedOptions(form({ tags: "Media", level: 90 }))).toBe(2);
  });
});

describe("newSizeBytes and wayUnavailable", () => {
  it("estimates one disk's space less the file system's own share, and none before a choice", () => {
    const bytes = Number(disk("sdb").size);
    expect(newSizeBytes(form(), [empty("sdb")])).toBe(bytes);
    expect(newSizeBytes(form(), [])).toBeNull();
  });

  it("estimates several disks by the way, once enough are chosen", () => {
    const several = form({ mode: "multi" });
    const two = [empty("sdb"), empty("sdc")];
    const bytes = Number(disk("sdb").size);
    expect(newSizeBytes(several, two)).toBe(bytes);
    expect(newSizeBytes({ ...several, profile: "raid0" }, two)).toBe(bytes * 2);
    expect(newSizeBytes(several, [empty("sdb")])).toBeNull();
  });

  it("says how many more to tick, or how many the way needs when the NAS has too few", () => {
    expect(wayUnavailable("raid1", 0, 3)).toEqual({ kind: "more", count: 2 });
    expect(wayUnavailable("raid1", 2, 3)).toBeNull();
    expect(wayUnavailable("raid10", 2, 3)).toEqual({ kind: "needs", need: 4 });
  });
});

describe("toFlowChoices and the run's questions", () => {
  it("starts several disks as BTRFS with the way, and one disk with its format", () => {
    expect(
      toFlowChoices(form({ tags: " Media , Photos ", format: "xfs" }), [
        empty("sdb"),
      ]),
    ).toMatchObject({
      kind: "single",
      format: "xfs",
      profile: null,
      tags: "Media,Photos",
      level: 85,
    });
    expect(
      toFlowChoices(form({ mode: "multi", format: "xfs" }), [
        empty("sdb"),
        empty("sdc"),
      ]),
    ).toMatchObject({ kind: "multi", format: "btrfs", profile: "raid1" });
  });

  it("shows a run's devices in their groups, as chosen", () => {
    const run = toFlowChoices(form({ mode: "multi" }), [empty("sdb"), reuse]);
    const offered = choicesOfRun(run);
    expect(offered.empty.map((c) => c.disk.devicename)).toEqual(["sdb"]);
    expect(offered.reuse.map((c) => c.disk.devicename)).toEqual(["sdd"]);
    const shown = formOfRun(run, undefined);
    expect(shown).toMatchObject({ mode: "multi", tags: "" });
    expect(chosenOf(shown, offered)).toHaveLength(2);
  });

  it("names a device without /dev/", () => {
    expect(shortDevice("/dev/sdd")).toBe("sdd");
    expect(shortDevice("/dev/disk/by-id/x")).toBe("disk/by-id/x");
  });
});

describe("the pictures", () => {
  it("puts each block of a mirror on two different disks", () => {
    for (const row of wayBlocks("raid1", 3)) {
      expect(row.filter((b) => b !== null)).toHaveLength(2);
      expect(new Set(row.filter((b) => b !== null)).size).toBe(1);
    }
  });

  it("fills every disk of a stripe, and one disk first when joining", () => {
    expect(
      wayBlocks("raid0", 2)
        .flat()
        .every((b) => b !== null),
    ).toBe(true);
    expect(wayBlocks("single", 2).map((row) => row[0])).toEqual([
      "A",
      "B",
      "C",
    ]);
  });

  it("cuts a label to fit, marking the cut", () => {
    expect(fit("sdb, sdc, sdd, sde, sdf", 10)).toBe("sdb, sdc,…");
    expect(fit("sdb", 10)).toBe("sdb");
  });
});

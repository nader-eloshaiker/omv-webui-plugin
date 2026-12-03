// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import {
  diskKindKey,
  DRIVE_KINDS_KEY,
  MAX_STORED_KINDS,
  readStoredKinds,
  withLearnedKinds,
} from "./driveKindStore.ts";

const disk = (model: string, serialnumber: string) => ({ model, serialnumber });

describe("a disk's key in the store", () => {
  it("is the same for the same disk, and never holds its serial number", () => {
    const key = diskKindKey(disk("Example HDD 4TB", "EXAMPLE-SERIAL-0101"));
    expect(key).toBe(
      diskKindKey(disk(" Example HDD 4TB ", "EXAMPLE-SERIAL-0101 ")),
    );
    expect(key).toMatch(/^[0-9a-z]{6,12}$/);
    expect(key).not.toContain("0101");
  });

  it("tells apart disks of one model by their serial numbers", () => {
    expect(
      diskKindKey(disk("Example HDD 4TB", "EXAMPLE-SERIAL-0101")),
    ).not.toBe(diskKindKey(disk("Example HDD 4TB", "EXAMPLE-SERIAL-0102")));
  });

  it("is none for a disk without a serial number, since its model may be shared", () => {
    expect(diskKindKey(disk("Virtual disk", ""))).toBeNull();
    expect(diskKindKey(disk("Virtual disk", "  "))).toBeNull();
  });
});

describe("the stored kinds", () => {
  const stored = (value: unknown) => ({ [DRIVE_KINDS_KEY]: value });

  it("are read from the store's JSON string", () => {
    const kinds = readStoredKinds(
      stored('{"v":1,"kinds":{"abc":"hdd","def":"ssd","ghi":"nvme"}}'),
    );
    expect([...kinds]).toEqual([
      ["abc", "hdd"],
      ["def", "ssd"],
      ["ghi", "nvme"],
    ]);
  });

  it("are none for an empty store, another version, or anything that is not ours", () => {
    for (const items of [
      [],
      {},
      null,
      "x",
      stored(42),
      stored("{not json"),
      stored('{"v":2,"kinds":{"abc":"hdd"}}'),
      stored('{"v":1}'),
      stored({ v: 1, kinds: { abc: "hdd" } }),
    ]) {
      expect(readStoredKinds(items).size).toBe(0);
    }
  });

  it("leave out a kind they do not know", () => {
    const kinds = readStoredKinds(
      stored('{"v":1,"kinds":{"abc":"tape","def":"ssd"}}'),
    );
    expect([...kinds]).toEqual([["def", "ssd"]]);
  });
});

describe("learning kinds", () => {
  it("adds what is new to what is stored", () => {
    const value = withLearnedKinds(new Map([["abc", "hdd"]]), [["def", "ssd"]]);
    expect(value).toBe('{"v":1,"kinds":{"abc":"hdd","def":"ssd"}}');
  });

  it("writes nothing when nothing is new", () => {
    expect(
      withLearnedKinds(new Map([["abc", "hdd"]]), [["abc", "hdd"]]),
    ).toBeNull();
    expect(withLearnedKinds(new Map(), [])).toBeNull();
  });

  it("keeps the newest when there are more disks than it keeps", () => {
    const many = Array.from(
      { length: MAX_STORED_KINDS + 5 },
      (_, i) => [`k${i}`, "hdd"] as const,
    );
    const value = withLearnedKinds(new Map(), many);
    const kinds = readStoredKinds({ [DRIVE_KINDS_KEY]: value });
    expect(kinds.size).toBe(MAX_STORED_KINDS);
    expect(kinds.has("k0")).toBe(false);
    expect(kinds.has(`k${MAX_STORED_KINDS + 4}`)).toBe(true);
  });
});

// SPDX-License-Identifier: GPL-3.0-or-later
// The Add storage prototype's pure logic: what is chosen, what each way gives, what is missing, and
// the words the buttons and the confirmation use. Lab fixtures only.
import { describe, expect, it } from "vitest";
import type { StorageForm } from "./storageModel.ts";
import {
  BLOCKED,
  chosenDevices,
  combinable,
  confirmLabel,
  confirmText,
  initialStorage,
  newSizeGiB,
  OFFERED,
  primaryLabel,
  storageProblems,
  usableGiB,
  wayUnavailable,
} from "./storageModel.ts";

const form = (patch: Partial<StorageForm>): StorageForm => ({
  ...initialStorage(OFFERED),
  ...patch,
});

describe("the disks on offer", () => {
  it("chooses nothing when more than one could be chosen, and the only one when it is alone", () => {
    expect(initialStorage(OFFERED).one).toBeNull();
    const only = OFFERED.filter((d) => d.id === "sdb");
    expect(initialStorage(only).one).toBe("sdb");
  });

  it("combines disks only, never the RAID array", () => {
    expect(combinable(OFFERED).map((d) => d.id)).toEqual(["sdb", "sdc", "sdd"]);
  });

  it("never offers a disk it also lists as unusable", () => {
    const offered = new Set(OFFERED.map((d) => d.id));
    expect(BLOCKED.filter((d) => offered.has(d.id))).toEqual([]);
  });

  it("keeps the listed order whatever order the disks were ticked in", () => {
    const chosen = chosenDevices(
      form({ mode: "several", several: ["sdd", "sdb", "sdc"] }),
      OFFERED,
    );
    expect(chosen.map((d) => d.id)).toEqual(["sdb", "sdc", "sdd"]);
  });
});

describe("what a way of combining gives", () => {
  it("halves a mirror and keeps all of a stripe or a join", () => {
    expect(usableGiB([8, 8], "raid1")).toBe(8);
    expect(usableGiB([8, 8, 8], "raid1")).toBe(12);
    expect(usableGiB([8, 8, 8], "raid0")).toBe(24);
    expect(usableGiB([8, 8, 8], "single")).toBe(24);
  });

  it("formats one disk to a little less than its size", () => {
    expect(newSizeGiB(form({ one: "sdd" }), OFFERED)).toBe(7.8);
    expect(newSizeGiB(form({}), OFFERED)).toBeNull();
  });

  it("says how many more to tick, or that the NAS has too few", () => {
    expect(wayUnavailable("raid1", 2, 3)).toBeNull();
    expect(wayUnavailable("raid1", 1, 3)).toBe("Choose 1 more disk.");
    expect(wayUnavailable("raid10", 3, 3)).toBe(
      "Needs 4 disks. Only 3 can be used here.",
    );
    expect(wayUnavailable("raid10", 2, 5)).toBe("Choose 2 more disks.");
  });
});

describe("what is missing", () => {
  it("asks for a disk, then for enough of them", () => {
    expect(storageProblems(form({}), OFFERED)).toEqual([
      { field: "disk", text: "Choose a disk." },
    ]);
    expect(storageProblems(form({ one: "sdb" }), OFFERED)).toEqual([]);
    expect(
      storageProblems(form({ mode: "several", several: ["sdb"] }), OFFERED),
    ).toEqual([{ field: "disk", text: "Choose at least 2 disks." }]);
    expect(
      storageProblems(
        form({
          mode: "several",
          several: ["sdb", "sdc", "sdd"],
          way: "raid10",
        }),
        OFFERED,
      )[0]?.text,
    ).toBe("Choose at least 4 disks for this way of combining them.");
  });
});

describe("the words of the act", () => {
  it("names the disk that is erased on the button", () => {
    expect(primaryLabel(form({}), OFFERED)).toBe("Add storage");
    expect(primaryLabel(form({ one: "sdd" }), OFFERED)).toBe(
      "Erase sdd and add storage",
    );
    expect(
      primaryLabel(
        form({ mode: "several", several: ["sdb", "sdc", "sdd"] }),
        OFFERED,
      ),
    ).toBe("Erase 3 disks and combine");
  });

  it("asks for every device name, in the order listed", () => {
    const three = chosenDevices(
      form({ mode: "several", several: ["sdd", "sdc", "sdb"] }),
      OFFERED,
    );
    expect(confirmText(three)).toBe("/dev/sdb /dev/sdc /dev/sdd");
    expect(confirmLabel(three)).toBe("Erase 3 disks and combine");
    const one = chosenDevices(form({ one: "sdd" }), OFFERED);
    expect(confirmText(one)).toBe("/dev/sdd");
    expect(confirmLabel(one)).toBe("Erase sdd and add");
  });
});

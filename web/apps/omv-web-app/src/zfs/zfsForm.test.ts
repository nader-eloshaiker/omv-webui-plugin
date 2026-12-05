// SPDX-License-Identifier: GPL-3.0-or-later
// The ZFS forms' rules (docs/design/redesign-zfs.md 4, 6, 7, 9.1; phase-5-zfs.md 0.7, 3.2, 4.2, 7.2;
// P3, P4, P6): the layout that follows the disks and is never Stripe or Triple parity, the pool's
// first free name, what a press refuses, what the run is given, which disk is taken as the new one,
// and the pool as it will be once a disk is replaced.
import type { DiskDevice, ZfsObject } from "@omv-webui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import type { PoolMember } from "../components/molecules/PoolPicture.tsx";
import type { ZfsDiskChoice } from "./zfsChoices.ts";
import {
  addFsChoicesOf,
  addFsProblems,
  blankAddFsForm,
  blankCreateForm,
  createChoicesOf,
  createFormOfDraft,
  createProblems,
  draftOfCreateForm,
  firstFreePoolName,
  inDeviceOrder,
  layoutOf,
  limitBytesOf,
  pickedOf,
  poolNameOf,
  protectionAfter,
  recommendedLayout,
  replacedPicture,
  replaceProblems,
  type AddFsForm,
  type CreateForm,
} from "./zfsForm.ts";
import type { PoolDisk, PoolReport, ReportGroup } from "./zfsModel.ts";
import type { PoolPictureData } from "./zfsPages.ts";

const GIB = 1024 ** 3;
const disk = (
  name: string,
  gib = 8,
  group: "empty" | "reuse" = "empty",
): ZfsDiskChoice => ({
  group,
  holds: [],
  byId: `/dev/disk/by-id/ata-${name}`,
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

describe("the layout follows the disks", () => {
  it.each([
    [0, null],
    [1, null],
    [2, "mirror"],
    [3, "raidz1"],
    [4, "raidz2"],
    [7, "raidz2"],
  ])("%i disks: %s", (count, layout) => {
    expect(recommendedLayout(count)).toBe(layout);
    expect(layoutOf(form(), count)).toBe(layout);
  });

  it("never recommends Stripe or Triple parity, and keeps the person's own choice", () => {
    for (let n = 0; n < 12; n += 1) {
      expect(recommendedLayout(n)).not.toBe("basic");
      expect(recommendedLayout(n)).not.toBe("raidz3");
    }
    expect(layoutOf(form({ layout: "basic" }), 1)).toBe("basic");
    expect(layoutOf(form({ layout: "raidz3" }), 2)).toBe("raidz3");
  });

  it("brings a draft back without Stripe, so it is never preselected (P4)", () => {
    const back = createFormOfDraft(
      draftOfCreateForm(form({ disks: ["a"], layout: "basic", name: "x" })),
    );
    expect(back.layout).toBeNull();
    expect(back.disks).toEqual(["a"]);
    expect(back.name).toBe("x");
    expect(createFormOfDraft(null)).toEqual(blankCreateForm());
  });
});

describe("the pool's name defaults to the first free one (9.1)", () => {
  it.each([
    [[], "pool1"],
    [["tank"], "pool1"],
    [["pool1"], "pool2"],
    [["POOL1", "pool2", "pool4"], "pool3"],
  ])("with %j taken: %s", (taken, name) => {
    expect(firstFreePoolName(taken)).toBe(name);
    expect(poolNameOf(form(), taken)).toBe(name);
  });

  it("keeps the person's own name, even one that is refused", () => {
    expect(poolNameOf(form({ name: "tank" }), ["tank"])).toBe("tank");
    expect(poolNameOf(form({ name: "" }), [])).toBe("");
  });

  it("is a name the form accepts", () => {
    const problems = createProblems(form({ disks: ["a", "b"] }), 2, ["pool1"]);
    expect(problems).toEqual([]);
  });
});

describe("what pressing Create refuses", () => {
  it("asks for a disk and a layout when nothing is chosen", () => {
    expect(createProblems(form(), 0, [])).toEqual([
      { field: "disks", kind: "min" },
      { field: "layout", kind: "chooseLayout" },
    ]);
  });

  it("asks for a layout with one disk: Stripe is never chosen for the person", () => {
    expect(createProblems(form({ disks: ["a"] }), 1, [])).toEqual([
      { field: "layout", kind: "chooseLayout" },
    ]);
  });

  it("asks for more disks for the chosen layout", () => {
    expect(createProblems(form({ layout: "raidz2" }), 3, [])).toEqual([
      { field: "disks", kind: "minFor", need: 4, layout: "raidz2" },
    ]);
  });

  it("refuses a pool name that is taken, reserved or a system folder (0.7)", () => {
    const of = (name: string) =>
      createProblems(form({ name }), 2, ["tank"]).find(
        (p) => p.field === "name",
      );
    expect(of("tank")).toMatchObject({ kind: "pool", problem: "taken" });
    expect(of("mirror1")).toMatchObject({ kind: "pool", problem: "reserved" });
    expect(of("srv")).toMatchObject({ kind: "pool", problem: "systemFolder" });
    expect(of("")).toMatchObject({ kind: "pool", problem: "pattern" });
    expect(of("photos")).toBeUndefined();
  });

  it("checks the first file system's name only when the pool holds one", () => {
    expect(
      createProblems(form({ fsName: "" }), 2, []).map((p) => p.field),
    ).toEqual(["fsName"]);
    expect(createProblems(form({ fsName: "", hold: "empty" }), 2, [])).toEqual(
      [],
    );
  });
});

describe("what the create run is given", () => {
  it("the disks in device order, the default name and the file system data", () => {
    const chosen = [disk("sdd"), disk("sdc"), disk("sdb", 8, "reuse")];
    const choices = createChoicesOf(
      form({ disks: chosen.map((c) => c.disk.devicefile) }),
      chosen,
      ["pool1"],
    );
    expect(choices?.targets.map((t) => t.disk.devicename)).toEqual([
      "sdb",
      "sdc",
      "sdd",
    ]);
    expect(choices).toMatchObject({
      kind: "create",
      layout: "raidz1",
      name: "pool2",
      fs: "data",
    });
    expect(choices?.usable).toBeGreaterThan(0);
  });

  it("no file system when it is left empty, and nothing while a press is refused", () => {
    const two = [disk("sdb"), disk("sdc")];
    expect(createChoicesOf(form({ hold: "empty" }), two, [])?.fs).toBeNull();
    expect(createChoicesOf(form(), [disk("sdb")], [])).toBeNull();
    expect(createChoicesOf(form({ name: "tank" }), two, ["tank"])).toBeNull();
  });

  it("puts disks in natural device order", () => {
    expect(
      inDeviceOrder([disk("sdb10"), disk("sdb2")]).map(
        (c) => c.disk.devicename,
      ),
    ).toEqual(["sdb2", "sdb10"]);
  });
});

describe("adding a file system", () => {
  const rows = [
    { type: "Filesystem", path: "tank/media" },
  ] as unknown as ZfsObject[];
  const add = (patch: Partial<AddFsForm>): AddFsForm => ({
    ...blankAddFsForm(),
    ...patch,
  });

  it("asks for a name, refuses one taken, and checks the limit only when there is one", () => {
    expect(addFsProblems(add({}), rows, "tank")).toEqual([
      { field: "name", kind: "fsEmpty" },
    ]);
    expect(addFsProblems(add({ name: "Media" }), rows, "tank")).toEqual([
      {
        field: "name",
        kind: "fs",
        problem: "taken",
        name: "Media",
        pool: "tank",
      },
    ]);
    expect(
      addFsProblems(add({ name: "photos", amount: "x" }), rows, "tank"),
    ).toEqual([]);
    expect(
      addFsProblems(
        add({ name: "photos", limit: "upTo", amount: "0" }),
        rows,
        "tank",
      ),
    ).toEqual([{ field: "limit", kind: "limit" }]);
  });

  it("gives the run the name and the limit as the summary said them", () => {
    expect(
      addFsChoicesOf(
        add({ name: "photos", limit: "upTo", amount: " 500 ", unit: "G" }),
        rows,
        "tank",
      ),
    ).toEqual({
      kind: "addFs",
      pool: "tank",
      name: "photos",
      limit: { amount: "500", unit: "G" },
    });
    expect(addFsChoicesOf(add({ name: "photos" }), rows, "tank")?.limit).toBe(
      null,
    );
    expect(addFsChoicesOf(add({}), rows, "tank")).toBeNull();
  });

  it("draws the limit in bytes only when it is valid", () => {
    expect(limitBytesOf(add({ limit: "upTo", amount: "2", unit: "T" }))).toBe(
      2 * 1024 ** 4,
    );
    expect(limitBytesOf(add({ limit: "upTo", amount: "" }))).toBeNull();
    expect(limitBytesOf(add({ limit: "none", amount: "5" }))).toBeNull();
  });
});

describe("replacing a disk", () => {
  const mirror: ReportGroup = {
    class: "data",
    vdev: "mirror-0",
    layout: "mirror",
    state: "DEGRADED",
    entries: [],
  };
  const spares: ReportGroup = {
    class: "spares",
    vdev: null,
    layout: "single",
    state: "",
    entries: [],
  };
  const poolDisk = (
    name: string,
    role: PoolDisk["role"],
    group: ReportGroup = mirror,
  ): PoolDisk => ({
    disk: {
      name,
      state: "ONLINE",
      read: 0,
      write: 0,
      checksum: 0,
      resilvering: false,
      was: null,
    },
    role,
    group,
    pair: null,
    path: `/dev/disk/by-id/ata-${name}-part1`,
  });
  const disks = [
    poolDisk("sdb", "missing"),
    poolDisk("sdc", "working"),
    poolDisk("sde", "spare", spares),
  ];
  mirror.entries = [
    { kind: "disk", disk: disks[0]?.disk ?? poolDisk("x", "working").disk },
    { kind: "disk", disk: disks[1]?.disk ?? poolDisk("x", "working").disk },
  ];

  it("asks for the disk being replaced and the new one", () => {
    expect(replaceProblems(undefined, undefined).map((p) => p.field)).toEqual([
      "old",
      "disks",
    ]);
    expect(replaceProblems(disks[0], disk("sdd"))).toEqual([]);
  });

  it("takes the only offered disk as the new one (old 7.2), never one of several", () => {
    expect(pickedOf(null, [disk("sdd")])?.disk.devicename).toBe("sdd");
    expect(pickedOf(null, [disk("sdd"), disk("sdf")])).toBeUndefined();
    expect(
      pickedOf("/dev/disk/by-id/ata-sdf", [disk("sdd"), disk("sdf")])?.disk
        .devicename,
    ).toBe("sdf");
  });

  it("puts the new disk in the old one's place, after a spare standing in", () => {
    const spareOld = poolDisk("sdf", "working").disk;
    const spareNew = poolDisk("sdg", "working").disk;
    const report: PoolReport = {
      known: true,
      name: "tank",
      state: "DEGRADED",
      scan: null,
      dataErrors: 0,
      groups: [
        {
          ...mirror,
          entries: [
            {
              kind: "spare",
              vdev: "spare-0",
              state: "ONLINE",
              old: spareOld,
              new: spareNew,
            },
            ...mirror.entries,
          ],
        },
      ],
    };
    const group = report.known ? report.groups[0] : undefined;
    const old: PoolDisk = {
      ...poolDisk("sdb", "missing"),
      group: group ?? mirror,
    };
    old.disk = (group?.entries[1] as { disk: PoolDisk["disk"] }).disk;
    const member = (id: string): PoolMember => ({
      id,
      role: "working",
      shape: "disk",
    });
    const picture: PoolPictureData = {
      groups: [
        {
          layout: "mirror",
          members: [member("sdf"), member("sdg"), member(""), member("sdc")],
        },
      ],
      spares: [],
      classes: [],
    };
    const added: PoolMember = {
      id: "sdd",
      role: "joining",
      shape: "hdd",
      note: "In place of sdb",
    };
    const after = replacedPicture(picture, report, old, added);
    expect(after.groups[0]?.members.map((m) => m.id)).toEqual([
      "sdf",
      "sdg",
      "sdd",
      "sdc",
    ]);
    expect(replacedPicture(picture, report, undefined, added)).toBe(picture);
    expect(replacedPicture(picture, report, old, null)).toBe(picture);
  });

  it("says what the group can lose once the new disk is in", () => {
    expect(disks[0] && protectionAfter(disks[0])).toBe(1);
  });
});

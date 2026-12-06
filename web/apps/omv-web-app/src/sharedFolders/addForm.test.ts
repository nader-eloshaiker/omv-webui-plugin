// SPDX-License-Identifier: GPL-3.0-or-later
// The add form's own logic (redesign-shares 4; 0.5, 0.6, 0.9; services 0.4, 0.10; 7.4): the storage it
// opens with and the order of the storage cards, the NAS's own network for Linux sharing, the form as
// it opens, the folder sent, the problems in the order of the form, the NFS client sent and the
// access list a new folder is given.
import type {
  ConfiguredFilesystem,
  UserAccount,
} from "@omv-webui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import type { Connection } from "../network/connection.ts";
import type { DeviceRow } from "../network/dto.ts";
import { accessModel } from "./accessModel.ts";
import {
  addShareProblems,
  changedOptions,
  defaultStorage,
  homeNetwork,
  initialAddForm,
  nfsClient,
  privilegesOf,
  relDirPath,
  storageCards,
  usedOf,
  type AddShareForm,
} from "./addForm.ts";
import type { FsOffered } from "./shareActions.ts";

const GiB = 1024 ** 3;
const fs = (dev: string, free: number, size = 100): ConfiguredFilesystem =>
  ({
    devicefile: `/dev/${dev}`,
    available: String(free * GiB),
    size: String(size * GiB),
    type: "ext4",
  }) as ConfiguredFilesystem;
const offered = (
  dev: string,
  free: number,
  usage: FsOffered["usage"] = "below",
): FsOffered =>
  ({ fs: fs(dev, free), candidate: { uuid: dev }, usage }) as FsOffered;

const user = (name: string): UserAccount => ({
  name,
  comment: "",
  groups: ["users"],
});
const MODEL = accessModel([user("alex"), user("sam")], [], "");

const form = (over: Partial<AddShareForm> = {}): AddShareForm => ({
  ...initialAddForm({
    fs: "/dev/sdb1",
    model: MODEL,
    smbBlocked: false,
    home: true,
  }),
  name: "Photos",
  ...over,
});
const CTX = {
  model: MODEL,
  folders: [],
  mntentref: "entry",
  nfsNoVersions: false,
};

describe("the storage (4; 0.6)", () => {
  it("opens with the one handed over, else the roomiest that is not nearly full, else the only one", () => {
    const a = offered("sda1", 10);
    const b = offered("sdb1", 50);
    const full = offered("sdc1", 90, "critical");
    expect(defaultStorage([a, b, full], null)).toBe(b);
    expect(defaultStorage([a, b], "/dev/sda1")).toBe(a);
    expect(defaultStorage([a, b], "/dev/gone")).toBe(b);
    expect(defaultStorage([full], null)).toBe(full);
    expect(defaultStorage([full, offered("sdd1", 80, "warning")], null)).toBe(
      undefined,
    );
  });

  it("orders the cards most free first, then those that cannot hold one, the system drive last", () => {
    const cards = storageCards({
      offered: [offered("sda1", 10), offered("sdb1", 50)],
      cannot: [
        { fs: fs("sys", 90), reason: "system" },
        { fs: fs("off", 5), reason: "notMounted" },
      ],
    });
    expect(
      cards.map((c) =>
        c.kind === "offered" ? c.offered.fs.devicefile : c.fs.devicefile,
      ),
    ).toEqual(["/dev/sdb1", "/dev/sda1", "/dev/off", "/dev/sys"]);
  });

  it("gives the part used for the card's bar", () => {
    expect(usedOf(fs("a", 25))).toBeCloseTo(0.75);
    expect(usedOf({ available: "", size: "" })).toBeUndefined();
  });
});

describe("homeNetwork (7.4)", () => {
  const device = (over: Partial<DeviceRow>): DeviceRow =>
    ({
      devicename: "eth0",
      type: "ethernet",
      address: "192.0.2.10",
      prefix: 24,
      address6: "",
      prefix6: -1,
      ...over,
    }) as DeviceRow;
  const loading: Connection = { kind: "loading" };

  it("takes the network of the one interface with an IPv4 address", () => {
    expect(
      homeNetwork(loading, [
        device({}),
        device({
          devicename: "lo",
          type: "loopback",
          address: "127.0.0.1",
          prefix: 8,
        }),
      ]),
    ).toBe("192.0.2.0/24");
  });

  it("knows none when several networks are found, or none at all", () => {
    expect(
      homeNetwork(loading, [
        device({}),
        device({ devicename: "eth1", address: "198.51.100.5" }),
      ]),
    ).toBeNull();
    expect(homeNetwork(loading, undefined)).toBeNull();
  });
});

describe("the form as it opens", () => {
  it("has Windows and Mac on, Linux off and read only, guests off", () => {
    const f = initialAddForm({
      fs: null,
      model: MODEL,
      smbBlocked: false,
      home: false,
    });
    expect(f).toMatchObject({
      who: "everyone",
      smb: true,
      nfs: false,
      nfsReach: "one",
      nfsAccess: "ro",
      guest: false,
      table: false,
    });
    expect(
      initialAddForm({ fs: null, model: MODEL, smbBlocked: true, home: true }),
    ).toMatchObject({ smb: false, nfsReach: "home" });
  });

  it("sends the name as the folder unless another or the whole is chosen", () => {
    expect(relDirPath(form())).toBe("Photos");
    expect(relDirPath(form({ path: "media/photos/" }))).toBe("media/photos");
    expect(relDirPath(form({ whole: true }))).toBe("/");
  });

  it("counts what is changed inside each More options", () => {
    expect(changedOptions(form())).toEqual({ name: 0, where: 0, how: 0 });
    expect(
      changedOptions(
        form({ comment: "Ours", path: "Other", guest: true, readonly: true }),
      ),
    ).toEqual({ name: 1, where: 1, how: 2 });
  });
});

describe("addShareProblems (0.5, 0.9; services 0.10)", () => {
  it("is empty for the form as it opens, with a name", () => {
    expect(addShareProblems(form(), CTX)).toEqual([]);
  });

  it("refuses in the order of the form", () => {
    const problems = addShareProblems(
      form({
        name: "",
        fs: null,
        who: "chosen",
        nfs: true,
        nfsReach: "one",
        nfsComputer: "not an address",
      }),
      { ...CTX, mntentref: "", nfsNoVersions: true },
    );
    expect(problems.map((p) => p.field)).toEqual([
      "name",
      "fs",
      "who",
      "nfsComputer",
      "nfsVersions",
    ]);
  });

  it("lets a folder with guests and nobody else through, and one not shared", () => {
    expect(addShareProblems(form({ who: "chosen", guest: true }), CTX)).toEqual(
      [],
    );
    expect(addShareProblems(form({ who: "chosen", smb: false }), CTX)).toEqual(
      [],
    );
  });

  it("refuses a space in the name or the folder only for Linux sharing", () => {
    expect(addShareProblems(form({ name: "Family Photos" }), CTX)).toEqual([]);
    expect(
      addShareProblems(form({ name: "Family Photos", nfs: true }), CTX),
    ).toEqual([{ field: "nfsSpace" }]);
    expect(
      addShareProblems(form({ path: "my photos", nfs: true }), CTX),
    ).toEqual([{ field: "nfsSpace" }]);
  });
});

describe("nfsClient (services 0.4)", () => {
  it("sends the NAS's network, one computer, or every computer", () => {
    expect(nfsClient(form({ nfsReach: "home" }), "192.0.2.0/24")).toBe(
      "192.0.2.0/24",
    );
    expect(nfsClient(form({ nfsReach: "home" }), null)).toBeNull();
    expect(
      nfsClient(form({ nfsReach: "one", nfsComputer: " 192.0.2.10 " }), null),
    ).toBe("192.0.2.10");
    expect(nfsClient(form({ nfsReach: "any" }), null)).toBe("*");
  });
});

describe("privilegesOf (0.4)", () => {
  it("gives what the card and the rows set, with no entry for No access", () => {
    expect(privilegesOf(form(), MODEL)).toEqual([
      { type: "user", name: "alex", perms: 7 },
      { type: "user", name: "sam", perms: 7 },
    ]);
    expect(
      privilegesOf(
        form({ who: "chosen", picked: { "user:sam": "ro" } }),
        MODEL,
      ),
    ).toEqual([{ type: "user", name: "sam", perms: 5 }]);
  });
});

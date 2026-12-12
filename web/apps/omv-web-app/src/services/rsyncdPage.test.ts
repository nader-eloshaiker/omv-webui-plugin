// SPDX-License-Identifier: GPL-3.0-or-later
// The Rsync server page's rules (redesign-services 2.4 and 5): the draft's one change, the table's
// order with problems first, and which folders the count, the warnings and the save bar name.
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import type {
  RsyncdModuleRow,
  SharedFolder,
} from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import {
  EMPTY_RSYNCD_DRAFT,
  openWithoutPassword,
  reachableRows,
  rsyncdChanges,
  rsyncdRows,
} from "./rsyncdPage.ts";

const MODULE = CONTRACT_EXAMPLES.rsyncdGetModuleList.several.value
  .data[0] as unknown as RsyncdModuleRow;

const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const folder = (n: number, name: string) =>
  ({ uuid: uuid(n), name, comment: "" }) as SharedFolder;
const module = (
  n: number,
  name: string,
  over: Partial<RsyncdModuleRow> = {},
): RsyncdModuleRow => ({
  ...MODULE,
  uuid: uuid(100 + n),
  sharedfolderref: uuid(n),
  sharedfoldername: name,
  name: name.toLowerCase(),
  enable: true,
  authusers: true,
  users: [{ name: "copier", password: true }],
  ...over,
});

describe("the draft's change", () => {
  it("counts the switch only while it differs from what was read", () => {
    expect(rsyncdChanges({ enable: true }, EMPTY_RSYNCD_DRAFT)).toEqual({
      count: 0,
    });
    expect(rsyncdChanges({ enable: true }, { enable: true })).toEqual({
      count: 0,
    });
    expect(rsyncdChanges({ enable: true }, { enable: false })).toEqual({
      enable: false,
      count: 1,
    });
    expect(rsyncdChanges({ enable: false }, { enable: true })).toEqual({
      enable: true,
      count: 1,
    });
  });
});

describe("the folders offered", () => {
  const folders = [
    folder(1, "Photos"),
    folder(2, "Media"),
    folder(3, "Backup"),
    folder(4, "Archive"),
  ];
  const modules = [
    module(1, "Photos"),
    module(2, "Media", { authusers: false, users: [] }),
    module(3, "Backup", { enable: false }),
    module(4, "Archive"),
    module(5, "Old"),
  ];

  it("puts a deleted folder first, then no password, then turned off, then by name", () => {
    const rows = rsyncdRows(modules, folders);
    expect(rows.map((r) => r.name)).toEqual([
      "Old",
      "Media",
      "Backup",
      "Archive",
      "Photos",
    ]);
    expect(rows[0]).toMatchObject({ gone: true, folder: undefined });
    expect(rows[1]).toMatchObject({ open: true });
  });

  it("knows no folder is gone while the folders are not read", () => {
    const rows = rsyncdRows(modules, undefined);
    expect(rows.some((r) => r.gone)).toBe(false);
    expect(rows.find((r) => r.name === "Old")?.gone).toBe(false);
  });

  it("does not call a folder turned off for itself open, even without a password", () => {
    const [row] = rsyncdRows(
      [module(3, "Backup", { enable: false, authusers: false, users: [] })],
      folders,
    );
    expect(row?.open).toBe(false);
  });

  it("counts and names only the folders rsync clients can reach", () => {
    const rows = rsyncdRows(modules, folders);
    expect(reachableRows(rows).map((r) => r.name)).toEqual([
      "Media",
      "Archive",
      "Photos",
    ]);
    expect(openWithoutPassword(rows).map((r) => r.name)).toEqual(["Media"]);
  });
});

// SPDX-License-Identifier: GPL-3.0-or-later
// The SMB page's rules (redesign-services 2.4 and 3; services 0.11, 11.2; shares 4.4): the draft's
// changes, the one read-change-write body, the checks before the save, and the table's order.
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import { SmbSetSettingsRequestSchema } from "@atrium-ui/react-api-omv/forms";
import type {
  SharedFolder,
  SmbSettings,
  SmbShareRow,
} from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import {
  EMPTY_SMB_DRAFT,
  notSharedFolders,
  openRows,
  smbChanges,
  smbProblems,
  smbRows,
  smbSaveRequest,
} from "./smbPage.ts";

const SETTINGS = CONTRACT_EXAMPLES.smbGetSettings.on.value as SmbSettings;
const SHARE = CONTRACT_EXAMPLES.smbGetShareList.one.value
  .data[0] as SmbShareRow;

const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const folder = (n: number, name: string) =>
  ({ uuid: uuid(n), name, comment: "" }) as SharedFolder;
const share = (n: number, name: string, over: Partial<SmbShareRow> = {}) =>
  ({
    ...SHARE,
    uuid: uuid(100 + n),
    sharedfolderref: uuid(n),
    sharedfoldername: name,
    enable: true,
    ...over,
  }) as SmbShareRow;

describe("the draft's changes", () => {
  it("counts nothing for an empty draft or one set back to the stored values", () => {
    expect(smbChanges(SETTINGS, EMPTY_SMB_DRAFT)).toEqual({ count: 0 });
    expect(
      smbChanges(SETTINGS, {
        enable: SETTINGS.enable,
        workgroup: SETTINGS.workgroup ?? "",
      }),
    ).toEqual({ count: 0 });
  });

  it("counts the switch and the workgroup once each", () => {
    expect(
      smbChanges(
        { enable: true, workgroup: "WORKGROUP" },
        { enable: false, workgroup: "HOME" },
      ),
    ).toEqual({ enable: false, workgroup: "HOME", count: 2 });
  });
});

describe("the save (services 0.11)", () => {
  it("sends the whole reply as read, with only the changed fields replaced", () => {
    const request = smbSaveRequest(SETTINGS, {
      enable: false,
      workgroup: "HOME",
    });
    expect(request).toEqual({ ...SETTINGS, enable: false, workgroup: "HOME" });
    const result = SmbSetSettingsRequestSchema["~standard"].validate(request);
    expect(result instanceof Promise ? ["async"] : result.issues).toBe(
      undefined,
    );
  });

  it("leaves a field alone that did not change", () => {
    expect(smbSaveRequest(SETTINGS, { workgroup: "HOME" })).toEqual({
      ...SETTINGS,
      workgroup: "HOME",
    });
    expect(smbSaveRequest(SETTINGS, { enable: false })).toEqual({
      ...SETTINGS,
      enable: false,
    });
  });
});

describe("the checks before the save (11.2, 4.4)", () => {
  it.each(["BAD/NAME", "X".repeat(16), "Gruppé", ""])(
    "refuses the workgroup %j",
    (workgroup) => {
      expect(smbProblems({ workgroup }, "nas")).toEqual([
        { kind: "workgroup" },
      ]);
    },
  );

  it("refuses to turn SMB on with a name longer than 15 characters", () => {
    expect(smbProblems({ enable: true }, "nas-living-room1.example")).toEqual([
      { kind: "hostTooLong", host: "nas-living-room1", length: 16 },
    ]);
    expect(smbProblems({ enable: true }, "nas")).toEqual([]);
    // Turning it off is never held back by the name.
    expect(smbProblems({ enable: false }, "nas-living-room1")).toEqual([]);
  });
});

describe("the shared folders table (2.2)", () => {
  it("puts a deleted folder, then a share turned off, before the rest by name", () => {
    const rows = smbRows(
      [
        share(1, "Public"),
        share(2, "Music", { enable: false }),
        share(3, "Films"),
        share(9, "Gone"),
      ],
      [folder(1, "Public"), folder(2, "Music"), folder(3, "Films")],
    );
    expect(rows.map((r) => [r.name, r.gone])).toEqual([
      ["Gone", true],
      ["Music", false],
      ["Films", false],
      ["Public", false],
    ]);
    expect(openRows(rows).map((r) => r.name)).toEqual(["Films", "Public"]);
  });

  it("names a share by its folder, and does not call it gone before the folders are read", () => {
    const [row] = smbRows([share(1, "Old name")], undefined);
    expect(row).toMatchObject({ name: "Old name", gone: false });
  });

  it("lists the folders with no share yet, by name", () => {
    expect(
      notSharedFolders(
        [folder(3, "Backups"), folder(1, "Photos"), folder(2, "Archive")],
        [share(1, "Photos")],
      ).map((f) => f.name),
    ).toEqual(["Archive", "Backups"]);
  });
});

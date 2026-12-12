// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { emptyRemote, newJobChoices, type JobChoices } from "./jobModel.ts";
import { jobPageChanges } from "./jobPage.ts";

const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
const C = "00000000-0000-4000-8000-00000000000c";

const local: JobChoices = {
  ...newJobChoices(A),
  to: { kind: "folder", uuid: B },
};

describe("jobPageChanges", () => {
  it("finds nothing when the page holds the job as stored", () => {
    const changes = jobPageChanges(local, { ...local }, undefined);
    expect(changes.changes).toEqual([]);
    expect(changes.need).toBe("save");
  });

  it("saves a change of When, email or the note to the band", () => {
    const now: JobChoices = {
      ...local,
      schedule: { ...local.schedule, frequency: "weekly" },
      sendemail: true,
      comment: "Weekly copy",
    };
    const changes = jobPageChanges(local, now, undefined);
    expect(changes.changes).toEqual(["when", "email", "note"]);
    expect(changes.need).toBe("save");
  });

  it("ignores the order a control wrote the schedule's keys in", () => {
    const reordered = Object.fromEntries(
      Object.entries(local.schedule).reverse(),
    ) as JobChoices["schedule"];
    expect(
      jobPageChanges(local, { ...local, schedule: reordered }, undefined)
        .changes,
    ).toEqual([]);
  });

  it("needs a trial for a changed side or deletion turned on", () => {
    const moved = jobPageChanges(
      local,
      { ...local, to: { kind: "folder", uuid: C } },
      undefined,
    );
    expect(moved.changes).toEqual(["to"]);
    expect(moved.need).toBe("trial");
    const deleting = jobPageChanges(
      local,
      { ...local, deletes: true },
      undefined,
    );
    expect(deleting.changes).toEqual(["deletesOn"]);
    expect(deleting.need).toBe("trial");
  });

  it("needs a trial when the direction turns round", () => {
    const remote = {
      kind: "remote" as const,
      remote: { ...emptyRemote("ssh"), host: "backup.example.org" },
    };
    const push: JobChoices = { ...local, to: remote };
    const pull: JobChoices = {
      ...local,
      from: remote,
      to: { kind: "folder", uuid: A },
    };
    const changes = jobPageChanges(push, pull, undefined);
    expect(changes.changes).toEqual(["from", "to"]);
    expect(changes.need).toBe("trial");
  });

  it("saves deletion turned off, and says when extra options still delete", () => {
    const deleting = { ...local, deletes: true };
    const off = jobPageChanges(deleting, local, undefined);
    expect(off.changes).toEqual(["deletesOff"]);
    expect(off.need).toBe("save");
    expect(off.deletionOff).toBe(true);
    expect(off.extraStillDeletes).toBe(false);
    expect(
      jobPageChanges(deleting, local, "--delete-after").extraStillDeletes,
    ).toBe(true);
  });

  it("saves a change of the key alone, which keeps the same address", () => {
    const remote = (key: string) => ({
      kind: "remote" as const,
      remote: {
        ...emptyRemote("ssh"),
        host: "backup.example.org",
        user: "backup",
        path: "/srv/copies",
        key,
      },
    });
    const before: JobChoices = { ...local, to: remote(A) };
    const changes = jobPageChanges(
      before,
      { ...before, to: remote(B) },
      undefined,
    );
    expect(changes.changes).toEqual(["to"]);
    expect(changes.need).toBe("save");
  });
});

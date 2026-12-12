// SPDX-License-Identifier: GPL-3.0-or-later
// The Rsync jobs list's pure rules (redesign-services 7), on the contract's captured list
// (rsyncGetList.several): each job's short sides, the summary's facts and the schedule split, the
// quick filters, the search, and the groups by where the copies go.
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import type { RsyncJobRow } from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import {
  filterCounts,
  groupOf,
  jobGroups,
  jobItems,
  jobsSummary,
  matchesFilter,
  matchesSearch,
  scheduleSplit,
  type JobItem,
} from "./jobsList.ts";

const ROWS = CONTRACT_EXAMPLES.rsyncGetList.several.value
  .data as unknown as RsyncJobRow[];
const [LOCAL, PUSH, PULL] = ROWS as [RsyncJobRow, RsyncJobRow, RsyncJobRow];

const row = (base: RsyncJobRow, change: Partial<RsyncJobRow> = {}) =>
  ({ ...base, ...change }) as RsyncJobRow;

/** The items with each job named by its note, the folders not yet read. */
const items = (rows: readonly RsyncJobRow[]): JobItem[] =>
  jobItems(rows, (r) => r.comment ?? "", undefined, undefined);

describe("jobItems", () => {
  it("shortens each side to the folder's name or the other computer's host", () => {
    const [local, push, pull] = items(ROWS);
    expect([local?.fromShort, local?.toShort]).toEqual(["Media", "Backup"]);
    expect([push?.fromShort, push?.toShort]).toEqual([
      "Media",
      "backup.example.org",
    ]);
    expect([pull?.fromShort, pull?.toShort]).toEqual([
      "backup.example.org",
      "Pulled",
    ]);
  });

  it("takes a folder's name from the folder list when it has the folder", () => {
    const folders = CONTRACT_EXAMPLES.shareMgmtGetList.populated.value.data;
    const folder = folders[0];
    const [local] = jobItems(
      [row(LOCAL, { src: { sharedfolderref: folder.uuid, uri: "" } })],
      (r) => r.comment ?? "",
      folders as never,
      [],
    );
    expect(local?.fromShort).toBe(folder.name);
  });

  it.each([
    ["no folder list yet", undefined, undefined, undefined],
    ["the folders gone", [], [], 2],
  ] as const)(
    "says which folders cannot be reached: %s",
    (_case, folders, fileSystems, count) => {
      const [local] = jobItems(
        [LOCAL],
        (r) => r.comment ?? "",
        folders,
        fileSystems,
      );
      expect(local?.unreachable?.length).toBe(count);
    },
  );

  it("reads deletion, trial and schedule from the stored options", () => {
    const [job] = items([
      row(LOCAL, { optiondelete: true, optiondryrun: true, enable: false }),
    ]);
    expect(job).toMatchObject({
      deletion: "option",
      trial: true,
      scheduled: false,
    });
  });
});

describe("the summary", () => {
  it("counts the jobs, those on a schedule and those started here", () => {
    const summary = jobsSummary(
      items([LOCAL, PUSH, row(PULL, { enable: false })]),
    );
    expect(summary).toMatchObject({ count: 3, scheduled: 2, manual: 1 });
  });

  it("names the jobs that delete and the trial-only jobs, by name, a trial job only as trial", () => {
    const summary = jobsSummary(
      items([
        row(PUSH, { comment: "b deletes", optiondelete: true }),
        row(LOCAL, { comment: "A deletes", extraoptions: "--delete-after" }),
        row(PULL, { comment: "trial", optiondelete: true, optiondryrun: true }),
      ]),
    );
    expect(summary.deleting.map((i) => i.name)).toEqual([
      "A deletes",
      "b deletes",
    ]);
    expect(summary.trial.map((i) => i.name)).toEqual(["trial"]);
  });

  it("names each job whose folder cannot be reached, with its first folder", () => {
    const summary = jobsSummary(
      jobItems([LOCAL, PULL], (r) => r.comment ?? "", [], []),
    );
    expect(
      summary.unreachable.map(({ item, folder }) => [item.name, folder]),
    ).toEqual([
      ["Media into Backup", LOCAL.src.sharedfolderref],
      ["The other computer's photos to Pulled", PULL.dest.sharedfolderref],
    ]);
  });

  it.each([
    [
      { count: 2, scheduled: 2, manual: 0 },
      { kind: "allScheduled", count: 2 },
    ],
    [
      { count: 1, scheduled: 0, manual: 1 },
      { kind: "allManual", count: 1 },
    ],
    [
      { count: 3, scheduled: 1, manual: 2 },
      { kind: "both", scheduled: 1, manual: 2 },
    ],
  ])("splits %o as %o", (counts, split) => {
    expect(scheduleSplit(counts)).toEqual(split);
  });
});

describe("the quick filters and the search", () => {
  const all = items([
    LOCAL,
    row(PUSH, { optiondelete: true }),
    row(PULL, { enable: false, optiondryrun: true }),
  ]);

  it("counts each filter", () => {
    expect(filterCounts(all)).toEqual({
      all: 3,
      schedule: 2,
      deletes: 1,
      trial: 1,
    });
  });

  it.each([
    [
      "all",
      [
        "Media into Backup",
        "Media to the other computer",
        "The other computer's photos to Pulled",
      ],
    ],
    ["schedule", ["Media into Backup", "Media to the other computer"]],
    ["deletes", ["Media to the other computer"]],
    ["trial", ["The other computer's photos to Pulled"]],
  ] as const)("shows the %s jobs", (filter, names) => {
    expect(
      all.filter((i) => matchesFilter(i, filter)).map((i) => i.name),
    ).toEqual(names);
  });

  it.each([
    ["", 3],
    ["  ", 3],
    ["MEDIA", 2],
    ["pulled", 1],
    ["backup.example", 2],
    ["dev-disk-by-uuid", 1],
    ["nothing like it", 0],
  ] as const)("finds %j in %i jobs", (search, count) => {
    expect(all.filter((i) => matchesSearch(i, search))).toHaveLength(count);
  });
});

describe("the groups", () => {
  it("puts each job where its copies go", () => {
    expect(items(ROWS).map(groupOf)).toEqual(["within", "to", "from"]);
    expect(groupOf(items([row(LOCAL, { type: "unknown" as never })])[0]!)).toBe(
      "other",
    );
  });

  it("orders the groups, sorts each by name and leaves out an empty one", () => {
    const groups = jobGroups(
      items([
        row(PUSH, { comment: "zeta" }),
        row(LOCAL),
        row(PUSH, { comment: "Alpha" }),
      ]),
    );
    expect(groups.map((g) => [g.key, g.items.map((i) => i.name)])).toEqual([
      ["to", ["Alpha", "zeta"]],
      ["within", ["Media into Backup"]],
    ]);
  });
});

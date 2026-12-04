// SPDX-License-Identifier: GPL-3.0-or-later
// The File systems list's rules (redesign-add-storage 2): each row's status, the order, the groups and
// the summary's facts, one by one.
import { CONTRACT_EXAMPLES } from "@omv-webui/react-api-omv/examples";
import type {
  ConfiguredFilesystem,
  DetectedFilesystem,
  MountedFilesystem,
} from "@omv-webui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import {
  byStatusThenFullest,
  configuredState,
  FOUND_STATE,
  foundItems,
  listSummary,
  mountedItems,
  usageState,
  type MountedItem,
} from "./fsList.ts";

const SDA1 = CONTRACT_EXAMPLES.fileSystemMgmtGetList.configured.value
  .data[0] as unknown as ConfiguredFilesystem;
const GIB = 1024 ** 3;

const row = (
  label: string,
  percent: number,
  over: Partial<ConfiguredFilesystem> = {},
): ConfiguredFilesystem => ({
  ...SDA1,
  uuid: `00000000-0000-4000-8000-${String(label.length).padStart(12, "0")}`,
  devicefile: `/dev/disk/by-label/${label}`,
  label,
  percentage: percent,
  size: String(100 * GIB),
  available: String(Math.round((100 - percent) * GIB)),
  usagewarnthreshold: 85,
  ...over,
});

const ROOT = {
  devicefile: "/dev/nvme0n1p2",
  canonicaldevicefile: "/dev/nvme0n1p2",
  parentdevicefile: "/dev/nvme0n1",
  mountpoint: "/",
  type: "ext4",
  label: "",
  uuid: "00000000-0000-4000-8000-000000000999",
  percentage: 10,
  size: String(20 * GIB),
  available: String(18 * GIB),
  usagewarnthreshold: 85,
} as unknown as MountedFilesystem;

describe("a row's status", () => {
  it.each([
    ["below", { status: "ok", word: "ok", reason: null }],
    ["warning", { status: "warning", word: "warning", reason: "pastLevel" }],
    ["critical", { status: "critical", word: "critical", reason: "full" }],
    ["unknown", { status: "unknown", word: "unknown", reason: "unread" }],
  ] as const)("how full it is: %s", (usage, state) => {
    expect(usageState(usage)).toEqual(state);
  });

  it.each([
    ["creating", "none", "running", "running", "creating"],
    ["setUpPending", "none", "pending", "pending", "setUpPending"],
    ["missing", "none", "critical", "missing", "missing"],
    ["notMounted", "none", "critical", "notMounted", "notMounted"],
    ["ok", "warning", "warning", "warning", "pastLevel"],
    ["ok", "below", "ok", "ok", null],
  ] as const)(
    "a set-up one, %s and %s, is %s",
    (mount, usage, status, word, reason) => {
      expect(configuredState(mount, usage)).toEqual({ status, word, reason });
    },
  );

  it("is Unknown, Not mounted, for one found on a disk", () => {
    expect(FOUND_STATE).toEqual({
      status: "unknown",
      word: "notMounted",
      reason: null,
    });
  });
});

describe("the order", () => {
  it("puts status first, worst first, then the fullest, with no reading last", () => {
    const at = (
      key: string,
      status: "ok" | "warning" | "critical" | "unknown" | "pending",
      percent: number | null,
    ) => ({ key, state: { status, word: status, reason: null }, percent });
    const sorted = byStatusThenFullest([
      at("a", "ok", 10),
      at("b", "ok", 60),
      at("c", "pending", null),
      at("d", "warning", 90),
      at("e", "critical", null),
      at("f", "ok", null),
      at("g", "unknown", null),
    ]);
    expect(sorted.map((r) => r.key)).toEqual([
      "e",
      "d",
      "g",
      "c",
      "b",
      "a",
      "f",
    ]);
  });

  it("puts the system drive among the others by the same rule", () => {
    const items = mountedItems(
      ROOT,
      [row("small", 5), row("big", 50), row("gone", 0, { status: 3 })],
      [],
    );
    expect(
      items.map((i) => (i.kind === "system" ? "system" : i.fs.label)),
    ).toEqual(["gone", "big", "system", "small"]);
  });

  it("reads a mount not applied yet as pending, not as a problem", () => {
    const [item] = mountedItems(
      undefined,
      [row("new", 0, { mounted: false })],
      ["fstab"],
    );
    expect(item?.state).toEqual({
      status: "pending",
      word: "pending",
      reason: "setUpPending",
    });
    expect(item?.percent).toBeNull();
  });

  it("keeps the found ones in the server's order, each Not mounted", () => {
    const found = [
      { uuid: "a", devicefile: "/dev/sdd1" },
      { uuid: "b", devicefile: "/dev/sr0" },
    ] as unknown as DetectedFilesystem[];
    const items = foundItems(found);
    expect(items.map((i) => i.fs.devicefile)).toEqual([
      "/dev/sdd1",
      "/dev/sr0",
    ]);
    expect(items.every((i) => i.state === FOUND_STATE)).toBe(true);
  });
});

describe("the summary", () => {
  const kinds = (items: MountedItem[], found?: number) =>
    listSummary(items, found).map((f) =>
      f.kind === "one" || f.kind === "several"
        ? `${f.kind}:${f.problem}:${f.status}`
        : f.kind === "count"
          ? `count:${String(f.count)}`
          : f.kind === "fullest"
            ? `fullest:${String(f.percent)}`
            : f.kind === "found"
              ? `found:${String(f.count)}`
              : f.kind,
    );

  it("counts what is mounted, says the fullest and how many more were found", () => {
    expect(kinds(mountedItems(ROOT, [row("data", 6)], []), 2)).toEqual([
      "count:2",
      "fullest:10",
      "found:2",
    ]);
  });

  it("says only the system drive is mounted when nothing else is set up", () => {
    expect(kinds(mountedItems(ROOT, [], []), 0)).toEqual(["onlySystem"]);
    expect(kinds(mountedItems(undefined, [], []), undefined)).toEqual([]);
  });

  it("names one problem and counts several, worst first, and leaves out the fullest", () => {
    const items = mountedItems(
      ROOT,
      [
        row("media", 91),
        row("full", 100, { available: "0" }),
        row("gone1", 0, { status: 3 }),
        row("gone2", 0, { status: 3 }),
        row("off", 0, { mounted: false }),
        row("unread", -1, { percentage: -1, size: "-1", available: "-1" }),
      ],
      [],
    );
    expect(kinds(items)).toEqual([
      "count:7",
      "several:missing:critical",
      "one:notMounted:critical",
      "one:full:critical",
      "one:pastLevel:warning",
      "one:unread:unknown",
    ]);
    const past = listSummary(items, undefined).find(
      (f) => f.kind === "one" && f.problem === "pastLevel",
    );
    expect(past?.kind === "one" && past.item.percent).toBe(91);
  });

  it("says the fullest when the only problem is a missing one", () => {
    expect(
      kinds(mountedItems(ROOT, [row("gone", 0, { status: 3 })], []), 0),
    ).toEqual(["count:2", "one:missing:critical", "fullest:10"]);
  });
});

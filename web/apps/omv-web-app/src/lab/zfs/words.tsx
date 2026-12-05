// SPDX-License-Identifier: GPL-3.0-or-later
// The ZFS prototypes' shared words for the pictures. Development only (UI-11). The build moves them
// into the catalogue.
import type { PoolPictureWords } from "../../components/molecules/PoolPicture.tsx";
import type { PoolSpaceBarWords } from "../../components/molecules/PoolSpaceBar.tsx";
import type { SnapshotLineWords } from "../../components/molecules/SnapshotLine.tsx";
import { formatBytes } from "../../format/format.ts";
import type { LayoutKey } from "../../zfs/zfsModel.ts";

export const LAYOUT_WORD: Record<LayoutKey, string> = {
  mirror: "Mirror",
  raidz1: "Parity (RAID-Z1)",
  raidz2: "Double parity (RAID-Z2)",
  raidz3: "Triple parity (RAID-Z3)",
  single: "Single disk",
  stripe: "Stripe",
  draid: "Distributed parity (dRAID)",
  other: "Other",
};

/** On a group's bracket: the plain word only, so the picture stays narrow. */
export const LAYOUT_SHORT: Record<LayoutKey, string> = {
  mirror: "Mirror",
  raidz1: "Parity",
  raidz2: "Double parity",
  raidz3: "Triple parity",
  single: "Single disk",
  stripe: "Stripe",
  draid: "dRAID",
  other: "",
};

export const POOL_WORDS: PoolPictureWords = {
  layouts: LAYOUT_SHORT,
  roles: {
    working: "Working",
    workingErrors: "Errors",
    rebuilding: "Rebuilding",
    failing: "Failing",
    failed: "Failed",
    missing: "Missing",
    removed: "Removed",
    offline: "Offline",
    spare: "Spare",
    standingIn: "Standing in",
    other: "Not known",
    joining: "New",
  },
  spareNote: "Waits",
};

export const SPACE_WORDS: PoolSpaceBarWords = {
  part: (name, used, limit) => (
    <>
      <strong>{name}</strong> {used}
      {limit ? ` of ${limit}` : ""}
    </>
  ),
  others: (count, used) => (
    <>
      <strong>
        {count === 1
          ? "1 other file system"
          : `${String(count)} other file systems`}
      </strong>{" "}
      {used}
    </>
  ),
  ownFolder: (used) => (
    <>
      <strong>The pool's own folder</strong> {used}
    </>
  ),
  free: (free) => (
    <>
      <strong>Free</strong> {free}
    </>
  ),
};

/** The highlighted bar's "others": every other file system and the pool's own folder. */
export const SPACE_WORDS_HIGHLIGHT: PoolSpaceBarWords = {
  ...SPACE_WORDS,
  others: (_count, used) => (
    <>
      <strong>The others on the pool</strong> {used}
    </>
  ),
};

export const SNAPSHOT_WORDS: SnapshotLineWords = {
  now: "Now",
  newest: "Newest",
  lost: "Changes since then are lost",
  older: (count) => `${String(count)} older`,
};

export const bytes = formatBytes;

export const GiB = 1024 ** 3;
export const TiB = 1024 ** 4;

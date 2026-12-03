// SPDX-License-Identifier: GPL-3.0-or-later
// Each disk's kind (journal 2026-11-27, item 1, and 2026-11-28). In order:
// - an NVMe disk is known by its name, and needs nothing;
// - a kind kept in OMV's per-user store (useStoredDriveKinds) is drawn from there, awake or asleep,
//   and the disk is not read for it again;
// - otherwise Smart.getInformation, which can wake a sleeping disk, is read once and only for a disk
//   that is awake: DiskMgmt.getList reports it awake, or the session's disk-health check read it in
//   the last five minutes. What it gives is kept in the store. A sleeping disk not in the store has no kind.
// The store is asked first, and a read waits for its answer, so a stored kind is never read again.
//
// The read shares the generated cache entry of a disk's details, so a disk page opened later shows
// what was read here, and a press there teaches the store too. It starts by itself only while the
// entry has never been read: `enabled` is false from the moment it holds a reply or a failure, so
// nothing starts it again (not focus, reconnect, a finished task's refresh of every query, or coming
// back). It is never retried and kept for the session (gcTime Infinity; emptied at sign-out), because
// a kind never changes. The same rule as the waking reads of useDiskReads.ts. Once asked it is never
// cancelled: the disk is awake by then whatever happens, so a page that unmounts mid-read (leaving
// it, or React's development double mount) keeps the answer instead of asking the disk again.
import type { DiskDevice } from "@omv-webui/react-api-omv/generated";
import {
  getSmartGetInformationQueryKey,
  smartGetInformation,
} from "@omv-webui/react-api-omv/generated";
import {
  driveKindOf,
  type DrivePictureKind,
} from "@omv-webui/react-ui-components";
import { useQueries } from "@tanstack/react-query";
import { useEffect } from "react";
import { diskHealth } from "../dashboard/diskHealth.ts";
import { isAwake } from "../dashboard/nasModel.ts";
import { diskKindKey } from "../disks/driveKindStore.ts";
import { useMemoryStore } from "../shell/memoryStore.ts";
import { useStoredDriveKinds } from "./useStoredDriveKinds.ts";

const WOKEN_FOR_MS = 5 * 60 * 1000;

const ONCE = {
  staleTime: Number.POSITIVE_INFINITY,
  gcTime: Number.POSITIVE_INFINITY,
  refetchOnMount: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  retry: false,
} as const;

/** Whether a disk is known by its name, so it needs no read. */
const byName = (disk: Pick<DiskDevice, "devicename">) =>
  driveKindOf(disk) !== null;

interface DriveKindsOptions {
  /**
   * `false`: never read a disk, only use the store and what this session has already read (a disk's
   * own page, whose reads are the reader's press). `true` by default.
   */
  read?: boolean;
}

/**
 * The kinds known so far, by `devicename`. A disk not in the map has no kind yet: it is asleep and
 * not in the store, its read failed or has not come back. `enabled` false calls nothing (a normal
 * user).
 */
export function useDriveKinds(
  disks: readonly DiskDevice[] | undefined,
  enabled: boolean,
  { read = true }: DriveKindsOptions = {},
): ReadonlyMap<string, DrivePictureKind | null> {
  const list = disks ?? [];
  const stored = useStoredDriveKinds(enabled);
  const check = useMemoryStore(diskHealth).result;
  const woken = new Set((check?.list.data ?? []).map((d) => d.devicename));
  // A disk the check read is awake for a while after it; OMV's shortest spin-down is 5 minutes.
  const justWoken = (disk: DiskDevice) =>
    check !== undefined &&
    woken.has(disk.devicename) &&
    Date.now() - check.readAt < WOKEN_FOR_MS;
  const storedKind = (disk: DiskDevice) => {
    const key = diskKindKey(disk);
    return key === null ? undefined : stored.kinds.get(key);
  };
  // Every disk the store does not know, so a reply this session (here or a disk page's press) is
  // seen; only an awake one is read, and only once the store has answered.
  const unknown = list.filter((d) => !byName(d) && storedKind(d) === undefined);
  const reads = useQueries({
    queries: unknown.map((disk) => {
      const ask = enabled && read && stored.settled;
      return {
        queryKey: getSmartGetInformationQueryKey({
          devicefile: disk.devicefile,
        }),
        // No abort signal: an unmount does not cancel it (see above).
        queryFn: () => smartGetInformation({ devicefile: disk.devicefile }),
        ...ONCE,
        // Only while the entry has never answered: once it holds a reply or a failure, never again.
        enabled: (query: { state: { status: string } }) =>
          ask &&
          query.state.status === "pending" &&
          (isAwake(disk) || justWoken(disk)),
      };
    }),
  });

  const kinds = new Map<string, DrivePictureKind | null>();
  const learned: [string, DrivePictureKind][] = [];
  for (const disk of list) {
    if (byName(disk)) {
      kinds.set(disk.devicename, driveKindOf(disk));
      continue;
    }
    const known = storedKind(disk);
    if (known !== undefined) {
      kinds.set(disk.devicename, known);
    }
  }
  unknown.forEach((disk, i) => {
    const data = reads[i]?.data;
    if (data === undefined) {
      return;
    }
    const kind = driveKindOf(disk, { rotationrate: data.rotationrate });
    kinds.set(disk.devicename, kind);
    const key = diskKindKey(disk);
    if (kind !== null && key !== null) {
      learned.push([key, kind]);
    }
  });

  // What was read and is not yet stored, as one write. The string keeps the effect from running
  // again for the same kinds; the store's merge makes a repeat harmless anyway.
  const toLearn = enabled ? JSON.stringify(learned) : "[]";
  const { learn, settled } = stored;
  useEffect(() => {
    if (settled && toLearn !== "[]") {
      learn(JSON.parse(toLearn) as [string, DrivePictureKind][]);
    }
  }, [toLearn, settled, learn]);

  return kinds;
}

// SPDX-License-Identifier: GPL-3.0-or-later
// The disks' kinds as already known, for pages that only draw them (the RAID forms, redesign-raid.md
// 4, 5): an NVMe disk by its name, any other from the drive-kind store Add storage and the dashboard
// fill (useStoredDriveKinds). Nothing here reads a disk and nothing is written to the store, so a
// sleeping disk is never woken for a picture; a disk the store does not know is drawn as a plain disk.
import type { DiskDevice } from "@atrium-ui/react-api-omv/generated";
import {
  driveKindOf,
  type DrivePictureKind,
} from "@atrium-ui/react-ui-components";
import { diskKindKey } from "../disks/driveKindStore.ts";
import { useStoredDriveKinds } from "./useStoredDriveKinds.ts";

export function useKeptDriveKinds(
  disks: readonly DiskDevice[] | undefined,
): ReadonlyMap<string, DrivePictureKind | null> {
  const stored = useStoredDriveKinds(true);
  const kinds = new Map<string, DrivePictureKind | null>();
  for (const disk of disks ?? []) {
    const named = driveKindOf(disk);
    if (named !== null) {
      kinds.set(disk.devicename, named);
      continue;
    }
    const key = diskKindKey(disk);
    const kept = key === null ? undefined : stored.kinds.get(key);
    if (kept !== undefined) {
      kinds.set(disk.devicename, kept);
    }
  }
  return kinds;
}

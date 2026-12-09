// SPDX-License-Identifier: GPL-3.0-or-later
// Each member disk's kind for the RAID pages' pictures (docs/design/redesign-raid.md 1): an NVMe disk
// by its name, else the kind kept in OMV's per-user store (journal 2026-12-04, "Disk kinds are kept in
// OMV's per-user store"), else a plain `disk` that claims no kind. These pages only READ the store:
// they never read a disk to learn its kind (Smart.getInformation can wake one) and never write the
// store (UI-4's one exception is the dashboard's). A kind the Disks page or a disk's page learned this
// session is in the store's session copy, so it shows here too.
import type { DiskDevice } from "@atrium-ui/react-api-omv/generated";
import { driveKindOf } from "@atrium-ui/react-ui-components";
import { diskKindKey } from "../disks/driveKindStore.ts";
import { diskOf } from "../raid/raidChoices.ts";
import type { ShapeOf } from "../raid/raidPages.ts";
import { useStoredDriveKinds } from "./useStoredDriveKinds.ts";

/** `enabled` false calls nothing. */
export function useRaidDriveKinds(
  disks: readonly DiskDevice[] | undefined,
  enabled = true,
): ShapeOf {
  const { kinds } = useStoredDriveKinds(enabled);
  return (device) => {
    const disk = diskOf(device, disks);
    if (disk === undefined) {
      return "disk";
    }
    const byName = driveKindOf(disk);
    if (byName !== null) {
      return byName;
    }
    const key = diskKindKey(disk);
    return (key === null ? undefined : kinds.get(key)) ?? "disk";
  };
}
